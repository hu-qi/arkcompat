#!/usr/bin/env node
/**
 * Tier-2 safe static inspector for installed OHPM packages (`oh_modules/`).
 * Never executes package scripts or loads untrusted code.
 * Checks each package for:
 *   - ArkTS/TypeScript type declarations (`types` field & `.d.ts`/`.d.ets`)
 *   - Entry file format (ESM vs CJS `index.js` collision risk)
 *   - Native shared libraries (`.so`)
 *   - Static references to Node.js built-ins and DOM/BOM globals
 *   - License and declared dependencies
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { extname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const NODE_SET = new Set([
  ...builtinModules,
  ...builtinModules.filter((m) => !m.startsWith("_")).map((m) => `node:${m}`),
]);
const DOM_GLOBALS = [
  "window",
  "document",
  "navigator",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "XMLHttpRequest",
  "EventSource",
  "MutationObserver",
  "ResizeObserver",
  "IntersectionObserver",
  "DOMParser",
  "XMLSerializer",
  "FileReader",
  "requestAnimationFrame",
  "getComputedStyle",
  "matchMedia",
  "alert",
  "confirm",
  "prompt",
];

function walkFiles(dir, maxFiles = 250, out = []) {
  if (!existsSync(dir) || out.length >= maxFiles) return out;
  for (const entry of readdirSync(dir)) {
    if (out.length >= maxFiles) break;
    if (entry === "oh_modules" || entry === "node_modules" || entry === ".git")
      continue;
    const full = join(dir, entry);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walkFiles(full, maxFiles, out);
    else if (st.isFile()) out.push(full);
  }
  return out;
}

function readJsonOrJson5(path) {
  const raw = readFileSync(path, "utf8");
  try {
    return JSON.parse(raw);
  } catch {
    // Minimal JSON5 fallback: strip line/block comments and trailing commas.
    const stripped = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":');
    try {
      return JSON.parse(stripped);
    } catch {
      return null;
    }
  }
}

export function inspectPackageDir(pkgDir, pkgName) {
  const manifestPath = existsSync(join(pkgDir, "oh-package.json5"))
    ? join(pkgDir, "oh-package.json5")
    : existsSync(join(pkgDir, "package.json"))
      ? join(pkgDir, "package.json")
      : null;
  const manifest = manifestPath ? readJsonOrJson5(manifestPath) : null;
  const files = walkFiles(pkgDir, 300);

  let dtsCount = 0;
  let detsCount = 0;
  let etsCount = 0;
  let jsCount = 0;
  let soCount = 0;
  let hasRootIndexJs = false;
  const nodeImports = new Set();
  const domHints = new Set();
  const scannedCodeLimit = 60;
  let scannedCode = 0;

  for (const file of files) {
    const rel = relative(pkgDir, file).replaceAll("\\", "/");
    const ext = extname(file).toLowerCase();
    if (file.endsWith(".d.ets")) detsCount++;
    else if (file.endsWith(".d.ts")) dtsCount++;
    else if (ext === ".ets") etsCount++;
    else if (ext === ".js" || ext === ".cjs" || ext === ".mjs") {
      jsCount++;
      if (rel === "index.js") hasRootIndexJs = true;
    } else if (ext === ".so") soCount++;

    if (
      scannedCode < scannedCodeLimit &&
      (ext === ".js" ||
        ext === ".cjs" ||
        ext === ".mjs" ||
        ext === ".ets" ||
        ext === ".ts") &&
      !file.endsWith(".d.ts") &&
      !file.endsWith(".d.ets")
    ) {
      let st;
      try {
        st = statSync(file);
      } catch {
        continue;
      }
      if (st.size > 256 * 1024) continue;
      scannedCode++;
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(
        /(?:require\(\s*['"]([^'"]+)['"]\s*\)|from\s+['"]([^'"]+)['"])/g,
      )) {
        const spec = m[1] ?? m[2];
        if (spec && NODE_SET.has(spec)) nodeImports.add(spec);
      }
      for (const g of DOM_GLOBALS) {
        if (new RegExp(`\\b${g}\\s*\\.`).test(text)) domHints.add(g);
      }
    }
  }

  const declaredTypes =
    typeof manifest?.types === "string" ? manifest.types : null;
  const hasTypes = Boolean(declaredTypes || dtsCount > 0 || detsCount > 0);
  const entryMain = typeof manifest?.main === "string" ? manifest.main : null;
  const directEtsReady =
    hasTypes &&
    (detsCount > 0 || dtsCount > 0) &&
    !(hasRootIndexJs && !etsCount && !detsCount);

  return {
    name: manifest?.name ?? pkgName,
    version: manifest?.version ?? null,
    license:
      typeof manifest?.license === "string"
        ? manifest.license
        : (manifest?.license?.type ?? null),
    main: entryMain,
    types: declaredTypes,
    filesScanned: files.length,
    counts: {
      dts: dtsCount,
      dets: detsCount,
      ets: etsCount,
      js: jsCount,
      so: soCount,
    },
    hasTypes,
    hasNativeSo: soCount > 0,
    hasRootIndexJs,
    directEtsReady,
    nodeImports: [...nodeImports].sort(),
    domHints: [...domHints].sort(),
  };
}

export function inspectOhModules(ohModulesDir) {
  const results = [];
  if (!existsSync(ohModulesDir)) {
    throw new Error(`oh_modules directory not found: ${ohModulesDir}`);
  }
  const top = readdirSync(ohModulesDir).sort();
  for (const entry of top) {
    if (entry.startsWith(".")) continue;
    const full = join(ohModulesDir, entry);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (!st.isDirectory()) continue;
    if (entry.startsWith("@")) {
      for (const sub of readdirSync(full).sort()) {
        const subFull = join(full, sub);
        if (statSync(subFull).isDirectory()) {
          results.push(inspectPackageDir(subFull, `${entry}/${sub}`));
        }
      }
    } else {
      results.push(inspectPackageDir(full, entry));
    }
  }
  return results.sort((a, b) => a.name.localeCompare(b.name));
}

async function main() {
  const args = process.argv.slice(2);
  const dirArg = args[0];
  if (!dirArg) {
    throw new Error(
      "Usage: node scripts/inspect-oh-modules.mjs <oh_modules_dir> [--out <path.json>]",
    );
  }
  const outIdx = args.indexOf("--out");
  const outPath =
    outIdx >= 0 && args[outIdx + 1] ? resolve(args[outIdx + 1]) : null;
  const packages = inspectOhModules(resolve(dirArg));
  const summary = {
    total: packages.length,
    withTypes: packages.filter((p) => p.hasTypes).length,
    missingTypes: packages.filter((p) => !p.hasTypes).length,
    withNativeSo: packages.filter((p) => p.hasNativeSo).length,
    withRootIndexJs: packages.filter((p) => p.hasRootIndexJs).length,
    withNodeImports: packages.filter((p) => p.nodeImports.length > 0).length,
    withDomHints: packages.filter((p) => p.domHints.length > 0).length,
  };
  const payload = {
    schemaVersion: "0.1.0",
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    summary,
    packages,
  };
  if (outPath) {
    await writeFile(outPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
    console.log(`Wrote ${outPath}`);
  }
  console.log(JSON.stringify(summary, null, 2));
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
