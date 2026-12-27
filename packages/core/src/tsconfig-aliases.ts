import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const maxTsconfigBytes = 1024 * 1024;
const maxSearchDepth = 2;
const skippedDirs = new Set([
  "node_modules",
  "oh_modules",
  ".git",
  "dist",
  "build",
  "coverage",
]);

function stripJsonCommentsAndTrailingCommas(raw: string): string {
  return raw
    .replace(
      /("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
      (match, str: string | undefined) => str ?? "",
    )
    .replace(/,(\s*[}\]])/g, "$1");
}

function collectAliasPatternsFromText(
  raw: string,
  configDir: string,
  out: Set<string>,
): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonCommentsAndTrailingCommas(raw));
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== "object") return;
  const compilerOptions = (parsed as { compilerOptions?: unknown })
    .compilerOptions;
  if (!compilerOptions || typeof compilerOptions !== "object") return;
  const baseUrl = (compilerOptions as { baseUrl?: unknown }).baseUrl;
  if (baseUrl === "." || baseUrl === "./") {
    try {
      const srcStat = lstatSync(join(configDir, "src"));
      if (srcStat.isDirectory() && !srcStat.isSymbolicLink()) {
        out.add("src/*");
      }
    } catch {
      // Ignore missing or unreadable src directory.
    }
  }
  const paths = (compilerOptions as { paths?: unknown }).paths;
  if (!paths || typeof paths !== "object" || Array.isArray(paths)) return;
  for (const [pattern, targets] of Object.entries(paths)) {
    if (!Array.isArray(targets) || targets.length === 0) continue;
    // Skip any alias that points into node_modules or oh_modules.
    if (
      targets.some(
        (t) =>
          typeof t === "string" &&
          /(?:^|[\\/])(?:node_modules|oh_modules)(?:[\\/]|$)/.test(t),
      )
    ) {
      continue;
    }
    // Never treat bare unprefixed names (e.g. "crypto") as internal aliases.
    if (!pattern.includes("*") && !/^[#@~]/.test(pattern)) continue;
    if (pattern.endsWith("/*")) {
      const prefix = pattern.slice(0, -1);
      if (prefix && !prefix.includes("*")) out.add(pattern);
    } else if (!pattern.includes("*")) {
      out.add(pattern);
    }
  }
}

function collectTargetStrings(value: unknown, out: string[]): boolean {
  if (typeof value === "string") {
    out.push(value);
    return true;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  for (const child of Object.values(value)) {
    if (!collectTargetStrings(child, out)) return false;
  }
  return out.length > 0;
}

function collectPackageImportsFromText(raw: string, out: Set<string>): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== "object") return;
  const imports = (parsed as { imports?: unknown }).imports;
  if (!imports || typeof imports !== "object" || Array.isArray(imports)) return;
  for (const [pattern, rawTarget] of Object.entries(imports)) {
    // Node.js subpath imports strictly start with '#'.
    if (!pattern.startsWith("#") || pattern.length < 2) continue;
    const targets: string[] = [];
    if (!collectTargetStrings(rawTarget, targets) || targets.length === 0) {
      continue;
    }
    if (
      targets.some(
        (t) =>
          !t.startsWith("./") ||
          /(?:^|[\\/])(?:node_modules|oh_modules)(?:[\\/]|$)/.test(t),
      )
    ) {
      continue;
    }
    const starIdx = pattern.indexOf("*");
    if (starIdx >= 0) {
      if (starIdx === pattern.length - 1) out.add(pattern);
    } else {
      out.add(pattern);
    }
  }
}

function collectBabelModuleResolverAliases(
  raw: string,
  out: Set<string>,
): void {
  // Static-only match for babel-plugin-module-resolver `alias: { '@foo': './path' }` blocks.
  if (!raw.includes("module-resolver")) return;
  const aliasBlock = /alias\s*:\s*\{([\s\S]{0,16384}?)\}/.exec(raw);
  if (!aliasBlock) return;
  const pairRe =
    /['"]([#@~][a-zA-Z0-9._/-]+)['"]\s*:\s*['"](\.{1,2}\/[^'"]*)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = pairRe.exec(aliasBlock[1]!)) !== null) {
    const key = match[1]!;
    const target = match[2]!;
    if (/(?:^|[\\/])(?:node_modules|oh_modules)(?:[\\/]|$)/.test(target)) {
      continue;
    }
    out.add(key);
    out.add(`${key}/*`);
  }
}

/** Safely collect internal compilerOptions.paths and babel module-resolver alias patterns (depth <= 2, no symlinks). */
export function collectTsconfigAliasPatterns(projectDir: string): string[] {
  const patterns = new Set<string>();
  const visit = (dir: string, depth: number) => {
    if (depth > maxSearchDepth) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      if (skippedDirs.has(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isFile() && entry.name === "package.json") {
        try {
          const stat = lstatSync(full);
          if (!stat.isFile() || stat.isSymbolicLink()) continue;
          if (stat.size > maxTsconfigBytes) continue;
          collectPackageImportsFromText(readFileSync(full, "utf8"), patterns);
        } catch {
          // Ignore unreadable package.json files.
        }
      } else if (
        entry.isFile() &&
        /^(?:tsconfig|jsconfig).*\.json$/i.test(entry.name)
      ) {
        try {
          const stat = lstatSync(full);
          if (!stat.isFile() || stat.isSymbolicLink()) continue;
          if (stat.size > maxTsconfigBytes) continue;
          collectAliasPatternsFromText(
            readFileSync(full, "utf8"),
            dirname(full),
            patterns,
          );
        } catch {
          // Ignore unreadable tsconfig/jsconfig files.
        }
      } else if (
        entry.isFile() &&
        /^babel\.config\.(?:[cm]?js)$/i.test(entry.name)
      ) {
        try {
          const stat = lstatSync(full);
          if (!stat.isFile() || stat.isSymbolicLink()) continue;
          if (stat.size > maxTsconfigBytes) continue;
          collectBabelModuleResolverAliases(
            readFileSync(full, "utf8"),
            patterns,
          );
        } catch {
          // Ignore unreadable babel config files.
        }
      } else if (
        entry.isFile() &&
        /^svelte\.config\.(?:[cm]?[jt]s)$/i.test(entry.name)
      ) {
        try {
          const libStat = lstatSync(join(dir, "src", "lib"));
          if (libStat.isDirectory() && !libStat.isSymbolicLink()) {
            patterns.add("$lib");
            patterns.add("$lib/*");
          }
        } catch {
          // Ignore missing src/lib directory.
        }
      } else if (entry.isDirectory() && depth < maxSearchDepth) {
        visit(full, depth + 1);
      }
    }
  };
  visit(projectDir, 0);
  return [...patterns].sort((a, b) => a.localeCompare(b));
}

/** Match an imported module specifier against collected tsconfig path alias patterns. */
export function matchesTsconfigAlias(
  moduleName: string,
  patterns: readonly string[],
): boolean {
  for (const pattern of patterns) {
    if (pattern.endsWith("*")) {
      const prefix = pattern.slice(0, -1);
      if (moduleName.startsWith(prefix)) return true;
    } else if (moduleName === pattern) {
      return true;
    }
  }
  return false;
}
