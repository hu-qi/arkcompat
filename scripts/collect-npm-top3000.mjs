#!/usr/bin/env node
/**
 * Bounded collector for the Top 3,000 popular npm packages (by downloads)
 * from the public read-only ecosyste.ms registry index, cross-referenced offline
 * against all 5,311 OHPM packages in data/catalog/ohpm-registry-index.json.
 *
 * Never installs packages or executes package scripts.
 * All unverified entries remain `reviewState: "candidate"`.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { classifyLicense, normalizeRepoKey } from "./build-ohpm-npm-crossref.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OHPM_INDEX_PATH = resolve(ROOT, "data/catalog/ohpm-registry-index.json");
const OUTPUT_PATH = resolve(ROOT, "data/catalog/npm-top3000-index.json");
const ECOSYSTEMS_BASE =
  "https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages";

async function fetchPage(page, perPage = 100, timeoutMs = 30000) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `${ECOSYSTEMS_BASE}?sort=downloads&order=desc&per_page=${perPage}&page=${page}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "User-Agent": "arkcompat-catalog/0.1.1",
        },
      });
      if (!res.ok) {
        if (attempt === 0 && res.status >= 500) continue;
        throw new Error(`HTTP ${res.status} on page ${page}`);
      }
      return await res.json();
    } catch (err) {
      if (attempt === 1) throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

export function buildNpmTopIndex(rawPackages, ohpmIndex) {
  const ohpmByLower = new Map();
  const ohpmByRepo = new Map();
  for (const pkg of ohpmIndex.packages) {
    ohpmByLower.set(pkg.name.toLowerCase(), pkg);
    const repoKey = normalizeRepoKey(pkg.repository);
    if (repoKey) {
      const list = ohpmByRepo.get(repoKey) ?? [];
      list.push(pkg);
      ohpmByRepo.set(repoKey, list);
    }
  }

  let exactOhpmCount = 0;
  let ohosScopedCount = 0;
  let repoMatchCount = 0;
  const seen = new Set();
  const packages = [];

  for (const raw of rawPackages) {
    if (!raw || typeof raw.name !== "string" || seen.has(raw.name)) continue;
    seen.add(raw.name);
    const lower = raw.name.toLowerCase();
    const repoKey = normalizeRepoKey(raw.repository_url);
    const exact = ohpmByLower.get(lower);
    const ohosScoped = !lower.startsWith("@")
      ? ohpmByLower.get(`@ohos/${lower}`) ??
        ohpmByLower.get(`@ohos/${lower.replaceAll("-", "_")}`)
      : undefined;
    const repoMatches = repoKey ? ohpmByRepo.get(repoKey) ?? [] : [];

    let ohpmMatchType = "none";
    let ohpmCandidate = null;
    if (exact) {
      ohpmMatchType = "exact";
      ohpmCandidate = { name: exact.name, version: exact.version ?? null };
      exactOhpmCount++;
    } else if (ohosScoped) {
      ohpmMatchType = "ohos-scoped";
      ohpmCandidate = {
        name: ohosScoped.name,
        version: ohosScoped.version ?? null,
      };
      ohosScopedCount++;
    } else if (repoMatches.length > 0) {
      const top = repoMatches
        .slice()
        .sort((a, b) => (b.downloads ?? -1) - (a.downloads ?? -1))[0];
      ohpmMatchType = "repo-match";
      ohpmCandidate = { name: top.name, version: top.version ?? null };
      repoMatchCount++;
    }

    packages.push({
      rank: packages.length + 1,
      name: raw.name,
      latestVersion:
        typeof raw.latest_release_number === "string"
          ? raw.latest_release_number
          : null,
      downloads: typeof raw.downloads === "number" ? raw.downloads : null,
      dependentsCount:
        typeof raw.dependent_packages_count === "number"
          ? raw.dependent_packages_count
          : null,
      license: typeof raw.licenses === "string" ? raw.licenses : null,
      licenseCategory: classifyLicense(raw.licenses),
      repoKey,
      ohpmMatchType,
      ohpmCandidate,
      reviewState: "candidate",
    });
  }

  return {
    schemaVersion: "0.1.0",
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    source: {
      npmRegistryFeed: "https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages?sort=downloads&order=desc",
      ohpmRegistryIndex: "data/catalog/ohpm-registry-index.json",
    },
    summary: {
      totalPackages: packages.length,
      ohpmExactMatches: exactOhpmCount,
      ohpmScopedMatches: ohosScopedCount,
      ohpmRepoMatches: repoMatchCount,
      noOhpmCandidate:
        packages.length - exactOhpmCount - ohosScopedCount - repoMatchCount,
      reviewedMappings: 0,
    },
    packages,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const limitIdx = args.indexOf("--limit");
  const limit =
    limitIdx >= 0 && args[limitIdx + 1] ? Number(args[limitIdx + 1]) : 3000;
  const pages = Math.ceil(limit / 100);
  const ohpmIndex = JSON.parse(await readFile(OHPM_INDEX_PATH, "utf8"));

  const all = [];
  const concurrency = 2;
  for (let start = 1; start <= pages; start += concurrency) {
    const batch = [];
    for (let p = start; p < start + concurrency && p <= pages; p++) {
      batch.push(fetchPage(p, 100));
    }
    const results = await Promise.all(batch);
    for (const rows of results) {
      if (Array.isArray(rows)) all.push(...rows);
    }
    if (start % 10 === 1 || start + concurrency > pages) {
      console.log(`Fetched ${all.length}/${limit} packages...`);
    }
  }

  const index = buildNpmTopIndex(all.slice(0, limit), ohpmIndex);
  const text = JSON.stringify(index, null, 2) + "\n";
  await writeFile(OUTPUT_PATH, text, "utf8");
  console.log(
    `Wrote ${OUTPUT_PATH} (${Buffer.byteLength(text, "utf8")} bytes)`,
  );
  console.log(JSON.stringify(index.summary, null, 2));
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
