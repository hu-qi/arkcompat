#!/usr/bin/env node
/**
 * Bounded, deterministic OHPM public registry graph discovery indexer.
 *
 * Respects access boundaries:
 * - Only queries public, unauthenticated GET `/oh-package/openapi/v1/detail/<pkg>`
 *   metadata and user-provided public seed lists.
 * - Does NOT bypass anti-replay verification (`204020`) on `POST /search` or `403`
 *   endpoints (`/sitemap.xml`, `/robots.txt`).
 * - Never executes package install scripts or infers verified compatibility
 *   (`reviewedMappings` stays `0`; every entry stays `reviewState: "candidate"`).
 */
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const OHPM_PACKAGE_NAME_RE =
  /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/i;
const OHPM_DETAIL_API =
  "https://ohpm.openharmony.cn/ohpmweb/registry/oh-package/openapi/v1/detail";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const DEFAULT_REPORTED_TOTAL = 5311;

export function isValidOhpmPackageName(name) {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= 214 &&
    !name.includes("..") &&
    OHPM_PACKAGE_NAME_RE.test(name)
  );
}

function cleanString(value, maxLen = 128) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function cleanLicense(value) {
  if (typeof value === "string") return cleanString(value, 128);
  if (value && typeof value === "object" && typeof value.type === "string") {
    return cleanString(value.type, 128);
  }
  return null;
}

function cleanRepoUrl(value) {
  const raw =
    typeof value === "string"
      ? value
      : value && typeof value === "object" && typeof value.url === "string"
        ? value.url
        : null;
  if (!raw) return null;
  return raw
    .trim()
    .replace(/^git\+/, "")
    .replace(/\.git$/, "")
    .slice(0, 256);
}

function cleanNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function cleanTimestamp(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return null;
  try {
    return new Date(ms).toISOString();
  } catch {
    return null;
  }
}

function cleanKeywords(value) {
  if (!Array.isArray(value)) return [];
  const unique = new Set();
  for (const item of value) {
    const text = cleanString(item, 64);
    if (text) unique.add(text);
    if (unique.size >= 16) break;
  }
  return [...unique];
}

function extractDepRowNames(section) {
  if (!section || typeof section !== "object" || !Array.isArray(section.rows)) {
    return [];
  }
  const names = [];
  for (const row of section.rows) {
    const raw =
      typeof row === "string"
        ? row
        : row && typeof row === "object" && typeof row.name === "string"
          ? row.name
          : null;
    if (raw && isValidOhpmPackageName(raw)) {
      names.push(raw);
    }
  }
  return names;
}

/** Generate bounded OHPM package name guesses from a GitCode { org: [repoName] } map. */
export function expandGitCodeRepoProbes(repoMap) {
  const probes = new Set();
  if (!repoMap || typeof repoMap !== "object" || Array.isArray(repoMap)) {
    return [];
  }
  const skipPrefixes = [
    "chromium",
    "linux_",
    "llvm",
    "gcc",
    "qemu",
    "kernel_",
    "bitfun_",
    "musl",
  ];
  for (const [org, list] of Object.entries(repoMap)) {
    if (!Array.isArray(list)) continue;
    for (const rawRepo of list) {
      if (typeof rawRepo !== "string" || !rawRepo.trim()) continue;
      const repo = rawRepo.trim();
      const lower = repo.toLowerCase();
      if (skipPrefixes.some((prefix) => lower.startsWith(prefix))) continue;
      const dashLower = lower.replaceAll("_", "-");
      const candidates = [`@ohos/${dashLower}`, dashLower];
      if (org === "CPF-ApplicationTPC") {
        candidates.push(`@ohos/${lower}`, lower);
      }
      if (lower.startsWith("ohos_") || lower.startsWith("ohos-")) {
        const suffix = lower.slice(5);
        candidates.push(
          `@ohos/${suffix.replaceAll("_", "-")}`,
          suffix.replaceAll("_", "-"),
        );
      } else if (lower.startsWith("third_party_")) {
        const suffix = lower.slice("third_party_".length);
        candidates.push(
          `@ohos/${suffix.replaceAll("_", "-")}`,
          suffix.replaceAll("_", "-"),
        );
      }
      for (const cand of candidates) {
        if (isValidOhpmPackageName(cand)) probes.add(cand);
      }
    }
  }
  return [...probes].sort((a, b) => a.localeCompare(b));
}

/**
 * Extract valid seed package names from heterogeneous seed inputs:
 * - string[]
 * - CatalogIndex ({ entries: [{ npm, ohpmCandidates }] })
 * - SeedPackages ({ packages: [{ npm, ohpmCandidates }] })
 * - OhpmRegistryIndex ({ packages: [{ name, dependencies }] })
 * - GitCode repo map ({ org: [repoName] })
 */
export function extractSeedBuckets(inputs) {
  const direct = [];
  const probes = [];
  const seen = new Set();

  const add = (list, name) => {
    if (!isValidOhpmPackageName(name)) return;
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push(name);
  };

  for (const data of inputs) {
    if (Array.isArray(data)) {
      for (const item of data) {
        if (typeof item === "string") add(direct, item);
      }
    } else if (data && typeof data === "object") {
      if (Array.isArray(data.entries)) {
        for (const entry of data.entries) {
          if (Array.isArray(entry?.ohpmCandidates)) {
            for (const cand of entry.ohpmCandidates) {
              if (cand && typeof cand.name === "string") add(direct, cand.name);
            }
          }
        }
      } else if (Array.isArray(data.packages)) {
        for (const pkg of data.packages) {
          if (pkg && typeof pkg.name === "string") {
            add(direct, pkg.name);
            if (Array.isArray(pkg.dependencies)) {
              for (const dep of pkg.dependencies) add(direct, dep);
            }
          } else if (pkg && typeof pkg.npm === "string") {
            add(probes, pkg.npm);
            if (Array.isArray(pkg.ohpmCandidates)) {
              for (const c of pkg.ohpmCandidates) add(direct, c);
            }
          }
        }
      } else {
        for (const probe of expandGitCodeRepoProbes(data)) {
          add(probes, probe);
        }
      }
    }
  }

  return { direct, probes };
}

export function extractSeedNames(inputs) {
  const { direct, probes } = extractSeedBuckets(inputs);
  return [...direct, ...probes];
}

function safeFixtureKey(name) {
  return name.replaceAll("/", "__");
}

async function readOfflineDetail(offlineDir, name) {
  const candidates = [
    join(offlineDir, "ohpm", `${safeFixtureKey(name)}.json`),
    join(offlineDir, "ohpm", `${safeFixtureKey(name.toLowerCase())}.json`),
  ];
  for (const file of candidates) {
    try {
      const text = await readFile(file, "utf8");
      return { ok: true, data: JSON.parse(text) };
    } catch {
      // Try next fixture key.
    }
  }
  return { ok: false, notFound: true, status: 404 };
}

async function fetchBoundedJson(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "arkcompat-ohpm-discover/0.1",
      },
    });
    if (res.status === 404) return { ok: false, notFound: true, status: 404 };
    if (!res.ok) return { ok: false, notFound: false, status: res.status };
    const text = await res.text();
    if (Buffer.byteLength(text, "utf8") > MAX_RESPONSE_BYTES) {
      return { ok: false, notFound: false, status: "size-limit" };
    }
    return { ok: true, data: JSON.parse(text) };
  } catch (err) {
    return {
      ok: false,
      notFound: false,
      status:
        err instanceof Error && err.name === "AbortError"
          ? "timeout"
          : "network-error",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function lookupOhpmDetail(name, opts) {
  const encoded = encodeURIComponent(name);
  const apiUrl = `${OHPM_DETAIL_API}/${encoded}`;
  if (opts.offlineDir) {
    const res = await readOfflineDetail(opts.offlineDir, name);
    return { res, apiUrl };
  }
  let attempt = 0;
  while (attempt < 2) {
    attempt++;
    const res = await fetchBoundedJson(apiUrl, opts.timeoutMs);
    if (
      res.ok ||
      res.notFound ||
      (res.status !== "timeout" && res.status !== 502 && res.status !== 503)
    ) {
      return { res, apiUrl };
    }
  }
  return { res: { ok: false, notFound: false, status: "timeout" }, apiUrl };
}

/**
 * Run bounded BFS over public OHPM detail endpoints to index discovered packages.
 */
export async function discoverOhpmRegistry(seedNames, options = {}) {
  const opts = {
    concurrency: options.concurrency ?? 10,
    timeoutMs: options.timeoutMs ?? 8000,
    maxVisits: options.maxVisits ?? 15000,
    reportedRegistryTotal:
      options.reportedRegistryTotal ?? DEFAULT_REPORTED_TOTAL,
    offlineDir: options.offlineDir ?? null,
    observedAt: options.observedAt ?? new Date().toISOString(),
    onProgress: options.onProgress ?? null,
    existingPackages: Array.isArray(options.existingPackages)
      ? options.existingPackages
      : [],
  };

  const highQueue = [];
  const probeQueue = [];
  const queuedKeys = new Set();
  const enqueue = (rawName, priority = "high") => {
    if (!isValidOhpmPackageName(rawName)) return false;
    const key = rawName.toLowerCase();
    if (queuedKeys.has(key)) return false;
    queuedKeys.add(key);
    if (priority === "high") highQueue.push(rawName);
    else probeQueue.push(rawName);
    return true;
  };

  const discoveredByKey = new Map();
  let edgesDiscovered = 0;

  for (const existing of opts.existingPackages) {
    if (existing && isValidOhpmPackageName(existing.name)) {
      const key = existing.name.toLowerCase();
      if (!discoveredByKey.has(key)) {
        discoveredByKey.set(key, existing);
        queuedKeys.add(key);
      }
      if (Array.isArray(existing.dependencies)) {
        for (const dep of existing.dependencies) {
          edgesDiscovered++;
          enqueue(dep, "high");
        }
      }
    }
  }

  for (const name of seedNames) {
    enqueue(name, "high");
  }
  for (const name of options.probeSeeds ?? []) {
    enqueue(name, "probe");
  }

  let highCursor = 0;
  let probeCursor = 0;
  let visits = 0;
  let notFoundProbes = 0;
  let lookupErrors = 0;

  function nextTarget() {
    if (visits >= opts.maxVisits) return null;
    if (highCursor < highQueue.length) return highQueue[highCursor++];
    if (probeCursor < probeQueue.length) return probeQueue[probeCursor++];
    return null;
  }

  async function worker() {
    while (visits < opts.maxVisits) {
      const targetName = nextTarget();
      if (!targetName) break;
      const currentVisit = ++visits;
      if (opts.onProgress && currentVisit % 100 === 0) {
        opts.onProgress({
          visits: currentVisit,
          discovered: discoveredByKey.size,
          queued: queuedKeys.size,
          notFoundProbes,
          lookupErrors,
        });
      }

      const { res, apiUrl } = await lookupOhpmDetail(targetName, opts);
      if (!res.ok) {
        if (res.notFound) notFoundProbes++;
        else lookupErrors++;
        continue;
      }

      const payload = res.data;
      const body =
        payload &&
        typeof payload === "object" &&
        payload.code === 200 &&
        payload.body &&
        typeof payload.body === "object"
          ? payload.body
          : null;

      if (
        !body ||
        typeof body.name !== "string" ||
        !isValidOhpmPackageName(body.name)
      ) {
        notFoundProbes++;
        continue;
      }

      const canonicalName = body.name;
      const canonicalKey = canonicalName.toLowerCase();
      const depNames = [
        ...extractDepRowNames(body.dependencies),
        ...extractDepRowNames(body.devDependencies),
      ];
      const uniqueDeps = [...new Set(depNames)].sort((a, b) =>
        a.localeCompare(b),
      );
      const dependentNames = extractDepRowNames(body.dependent);

      for (const neighbor of [...uniqueDeps, ...dependentNames]) {
        edgesDiscovered++;
        enqueue(neighbor, "high");
      }

      if (!discoveredByKey.has(canonicalKey)) {
        const org =
          cleanString(body.org, 64) ??
          (canonicalName.startsWith("@")
            ? canonicalName.slice(1, canonicalName.indexOf("/"))
            : null);
        discoveredByKey.set(canonicalKey, {
          name: canonicalName,
          org,
          packageType: cleanString(body.packageType, 32) ?? "OHPM",
          version: cleanString(body.version, 64),
          license: cleanLicense(body.license),
          repository: cleanRepoUrl(body.repository),
          publishTime: cleanTimestamp(body.publishTime),
          downloads: cleanNumber(body.downloads),
          likes: cleanNumber(body.likes),
          popularity: cleanNumber(body.popularity),
          keywords: cleanKeywords(body.keywords),
          dependencies: uniqueDeps,
          dependentsCount:
            cleanNumber(body.dependent?.total) ?? dependentNames.length,
          sourceUrl: `https://ohpm.openharmony.cn/#/cn/detail/${encodeURIComponent(canonicalName)}`,
          apiUrl,
          reviewState: "candidate",
        });
      }
    }
  }

  // Run waves so newly queued graph neighbors are drained before ending.
  const workerCount = Math.min(Math.max(1, opts.concurrency), 20);
  while (
    visits < opts.maxVisits &&
    (highCursor < highQueue.length || probeCursor < probeQueue.length)
  ) {
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
  }

  const packages = [...discoveredByKey.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const orgCounts = new Map();
  const licenseCounts = new Map();
  let scopedCount = 0;

  for (const pkg of packages) {
    if (pkg.name.startsWith("@")) scopedCount++;
    if (pkg.org) orgCounts.set(pkg.org, (orgCounts.get(pkg.org) ?? 0) + 1);
    const lic = pkg.license ?? "UNSPECIFIED";
    licenseCounts.set(lic, (licenseCounts.get(lic) ?? 0) + 1);
  }

  const topOrgs = [...orgCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 20)
    .map(([org, count]) => ({ org, count }));
  const topLicenses = [...licenseCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15)
    .map(([license, count]) => ({ license, count }));

  const reported =
    typeof opts.reportedRegistryTotal === "number" &&
    opts.reportedRegistryTotal > 0
      ? opts.reportedRegistryTotal
      : null;

  return {
    schemaVersion: "0.1.0",
    generatedAt: opts.observedAt,
    mode: opts.offlineDir ? "offline-fixtures" : "public-ohpm-detail-graph",
    coverageBoundary:
      "Discovered via unauthenticated OHPM UI browsing, public GitCode TPC/SIG repo probes, and breadth-first dependency/dependent graph expansion over GET /oh-package/openapi/v1/detail/<pkg>. Full registry enumeration is bounded because POST /openapi/v1/search enforces anti-replay parameter validation (code 204020), /sitemap.xml returns 403, and /-/all returns 404; complete dump requires an official OpenHarmony/Huawei export (DECISIONS.md D-04).",
    summary: {
      totalDiscovered: packages.length,
      totalVisited: visits,
      seedQueueTotal: queuedKeys.size,
      notFoundProbes,
      lookupErrors,
      edgesDiscovered,
      scopedCount,
      unscopedCount: packages.length - scopedCount,
      orgCount: orgCounts.size,
      reviewedMappings: 0,
      reportedRegistryTotal: reported,
      coveragePercentOfReported: reported
        ? Number(((packages.length / reported) * 100).toFixed(2))
        : null,
      topOrgs,
      topLicenses,
    },
    packages,
  };
}

/**
 * Derive candidate npm package names from discovered OHPM packages to expand npm<->OHPM seeds.
 */
export function buildNpmCrossLinkCandidates(ohpmPackages, existingSeeds) {
  const existingMap = new Map();
  for (const item of existingSeeds?.packages ?? []) {
    if (typeof item?.npm === "string") {
      existingMap.set(item.npm, new Set(item.ohpmCandidates ?? []));
    }
  }
  const npmLowerRe = /^[a-z0-9][a-z0-9._~-]*$/;
  const suggestions = new Map();

  for (const pkg of ohpmPackages) {
    let bare = null;
    if (!pkg.name.startsWith("@") && npmLowerRe.test(pkg.name)) {
      bare = pkg.name;
    } else if (pkg.name.startsWith("@ohos/")) {
      const rest = pkg.name.slice("@ohos/".length).toLowerCase();
      if (npmLowerRe.test(rest)) bare = rest;
    }
    if (!bare) continue;
    const set = suggestions.get(bare) ?? new Set();
    set.add(pkg.name);
    if (!pkg.name.startsWith("@")) set.add(`@ohos/${bare}`);
    suggestions.set(bare, set);
  }

  return [...suggestions.entries()]
    .map(([npmName, candSet]) => ({
      npm: npmName,
      ohpmCandidates: [...candSet].sort((a, b) => a.localeCompare(b)),
      alreadyInSeeds: existingMap.has(npmName),
    }))
    .sort((a, b) => a.npm.localeCompare(b.npm));
}

function parseArgs(argv) {
  const args = {
    seeds: [],
    output: "data/catalog/ohpm-registry-index.json",
    crossLinkOut: null,
    existingSeeds: "fixtures/developer/legacy-data/seed-packages.json",
    resume: null,
    concurrency: 10,
    timeoutMs: 8000,
    maxVisits: 15000,
    reportedTotal: DEFAULT_REPORTED_TOTAL,
    offlineDir: null,
    observedAt: null,
    progress: false,
  };
  for (let i = 0; i < argv.length; ) {
    const flag = argv[i];
    if (flag === "--progress") {
      args.progress = true;
      i += 1;
      continue;
    }
    const value = argv[i + 1];
    i += 2;
    if (!value) throw new Error(`Missing value for ${flag}`);
    if (flag === "--seed") args.seeds.push(value);
    else if (flag === "--output") args.output = value;
    else if (flag === "--cross-link-out") args.crossLinkOut = value;
    else if (flag === "--existing-seeds") args.existingSeeds = value;
    else if (flag === "--resume") args.resume = value;
    else if (flag === "--offline-dir") args.offlineDir = value;
    else if (flag === "--observed-at") args.observedAt = value;
    else if (flag === "--concurrency") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > 20) {
        throw new Error("--concurrency must be an integer between 1 and 20");
      }
      args.concurrency = n;
    } else if (flag === "--timeout-ms") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 500 || n > 30000) {
        throw new Error("--timeout-ms must be an integer between 500 and 30000");
      }
      args.timeoutMs = n;
    } else if (flag === "--max-visits") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > 50000) {
        throw new Error("--max-visits must be an integer between 1 and 50000");
      }
      args.maxVisits = n;
    } else if (flag === "--reported-total") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1) {
        throw new Error("--reported-total must be a positive integer");
      }
      args.reportedTotal = n;
    } else {
      throw new Error(`Unknown flag: ${flag}`);
    }
  }
  if (args.seeds.length === 0) {
    args.seeds.push(
      "fixtures/developer/legacy-data/ohpm-npm-sample-index.json",
      "fixtures/developer/legacy-data/seed-packages.json",
    );
  }
  return args;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const args = parseArgs(process.argv.slice(2));
  const inputs = await Promise.all(
    args.seeds.map(async (p) => JSON.parse(await readFile(p, "utf8"))),
  );
  const { direct, probes } = extractSeedBuckets(inputs);
  let existingPackages = [];
  if (args.resume) {
    try {
      const resumeData = JSON.parse(await readFile(args.resume, "utf8"));
      if (Array.isArray(resumeData?.packages)) {
        existingPackages = resumeData.packages;
      }
    } catch {
      // Optional resume index
    }
  }
  const index = await discoverOhpmRegistry(direct, {
    probeSeeds: probes,
    existingPackages,
    concurrency: args.concurrency,
    timeoutMs: args.timeoutMs,
    maxVisits: args.maxVisits,
    reportedRegistryTotal: args.reportedTotal,
    offlineDir: args.offlineDir,
    observedAt: args.observedAt ?? undefined,
    onProgress: args.progress
      ? (p) => console.error(JSON.stringify(p))
      : null,
  });
  await writeFile(args.output, JSON.stringify(index, null, 2) + "\n", "utf8");
  if (args.crossLinkOut) {
    let existing = { packages: [] };
    try {
      existing = JSON.parse(await readFile(args.existingSeeds, "utf8"));
    } catch {
      // Optional file
    }
    const candidates = buildNpmCrossLinkCandidates(index.packages, existing);
    await writeFile(
      args.crossLinkOut,
      JSON.stringify(candidates, null, 2) + "\n",
      "utf8",
    );
  }
  console.log(JSON.stringify(index.summary, null, 2));
}
