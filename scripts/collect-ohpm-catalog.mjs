#!/usr/bin/env node
/**
 * Bounded, deterministic OHPM/npm public metadata catalog indexer.
 *
 * Security & honesty invariants:
 * - Never executes untrusted package scripts or installs scanned packages.
 * - Never infers verified compatibility or substitute equivalence from a name match.
 * - Absence of a same-name OHPM package is recorded as `no-same-name-ohpm-observed`,
 *   NOT `missing-port`.
 * - Every output entry stays `reviewState: "candidate"` until human review + runtime evidence.
 */
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const PACKAGE_NAME_RE =
  /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const NPM_REGISTRY = "https://registry.npmjs.org";
const OHPM_DETAIL_API =
  "https://ohpm.openharmony.cn/ohpmweb/registry/oh-package/openapi/v1/detail";

export function validatePackageName(name) {
  if (typeof name !== "string" || name.length > 214 || !PACKAGE_NAME_RE.test(name)) {
    throw new Error(`Invalid package name: ${String(name)}`);
  }
  return name;
}

function cleanLicense(value) {
  if (typeof value === "string" && value.trim()) {
    return value.trim().slice(0, 128);
  }
  if (value && typeof value === "object" && typeof value.type === "string") {
    return value.type.trim().slice(0, 128);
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
  return raw.replace(/^git\+/, "").replace(/\.git$/, "").slice(0, 256);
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

async function fetchBoundedJson(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json", "User-Agent": "arkcompat-catalog/0.1" },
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
      status: err instanceof Error && err.name === "AbortError" ? "timeout" : "network-error",
    };
  } finally {
    clearTimeout(timer);
  }
}

function safeFixtureKey(name) {
  return name.replaceAll("/", "__");
}

async function readOfflineJson(offlineDir, kind, name) {
  const file = join(offlineDir, kind, `${safeFixtureKey(name)}.json`);
  try {
    const text = await readFile(file, "utf8");
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, notFound: true, status: 404 };
  }
}

async function lookupNpm(name, opts) {
  const encoded = encodeURIComponent(name);
  const sourceUrl = `${NPM_REGISTRY}/${encoded}/latest`;
  const result = opts.offlineDir
    ? await readOfflineJson(opts.offlineDir, "npm", name)
    : await fetchBoundedJson(sourceUrl, opts.timeoutMs);
  if (!result.ok) {
    return {
      name,
      version: null,
      license: null,
      repository: null,
      sourceUrl,
      status: result.notFound ? "not-found" : `error:${result.status}`,
    };
  }
  const d = result.data;
  if (!d || typeof d !== "object" || d.name !== name) {
    return {
      name,
      version: null,
      license: null,
      repository: null,
      sourceUrl,
      status: "error:unexpected-shape",
    };
  }
  return {
    name,
    version: typeof d.version === "string" ? d.version : null,
    license: cleanLicense(d.license),
    repository: cleanRepoUrl(d.repository),
    sourceUrl,
    status: "observed",
  };
}

async function lookupOhpm(name, opts) {
  const encoded = encodeURIComponent(name);
  const sourceUrl = `${OHPM_DETAIL_API}/${encoded}`;
  const result = opts.offlineDir
    ? await readOfflineJson(opts.offlineDir, "ohpm", name)
    : await fetchBoundedJson(sourceUrl, opts.timeoutMs);
  if (!result.ok) {
    return {
      name,
      version: null,
      license: null,
      repository: null,
      publishTime: null,
      downloads: null,
      likes: null,
      popularity: null,
      sourceUrl,
      status: result.notFound ? "not-found" : `error:${result.status}`,
    };
  }
  const payload = result.data;
  // OHPM returns { code: 200, body: "success" } when a package does not exist.
  const body =
    payload &&
    typeof payload === "object" &&
    payload.code === 200 &&
    payload.body &&
    typeof payload.body === "object"
      ? payload.body
      : null;
  if (!body || body.name !== name) {
    return {
      name,
      version: null,
      license: null,
      repository: null,
      publishTime: null,
      downloads: null,
      likes: null,
      popularity: null,
      sourceUrl,
      status: "not-found",
    };
  }
  return {
    name,
    version: typeof body.version === "string" ? body.version : null,
    license: cleanLicense(body.license),
    repository: cleanRepoUrl(body.repository),
    publishTime: cleanTimestamp(body.publishTime),
    downloads: cleanNumber(body.downloads),
    likes: cleanNumber(body.likes),
    popularity: cleanNumber(body.popularity),
    sourceUrl,
    status: "observed",
  };
}

export function normalizeSeedPackages(seedData) {
  if (!seedData || !Array.isArray(seedData.packages)) {
    throw new Error("Invalid seed file: expected { packages: [...] }");
  }
  const byNpm = new Map();
  for (const item of seedData.packages) {
    const npm = validatePackageName(item?.npm);
    const category =
      typeof item?.category === "string" && item.category.trim()
        ? item.category.trim()
        : "uncategorized";
    const candidates = Array.isArray(item?.ohpmCandidates)
      ? item.ohpmCandidates.map(validatePackageName)
      : [];
    const existing = byNpm.get(npm);
    if (existing) {
      for (const c of candidates) {
        if (!existing.ohpmCandidates.includes(c)) existing.ohpmCandidates.push(c);
      }
    } else {
      byNpm.set(npm, {
        npm,
        category,
        ohpmCandidates: [...new Set(candidates)],
      });
    }
  }
  return [...byNpm.values()].sort((a, b) => a.npm.localeCompare(b.npm));
}

async function mapWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function buildCatalog(seedData, options = {}) {
  const seeds = normalizeSeedPackages(seedData);
  const opts = {
    concurrency: options.concurrency ?? 6,
    timeoutMs: options.timeoutMs ?? 8000,
    offlineDir: options.offlineDir ?? null,
    observedAt: options.observedAt ?? new Date().toISOString(),
  };

  const entries = await mapWithConcurrency(seeds, opts.concurrency, async (seed) => {
    const npm = await lookupNpm(seed.npm, opts);
    const ohpmCandidates = [];
    for (const candidateName of seed.ohpmCandidates) {
      ohpmCandidates.push(await lookupOhpm(candidateName, opts));
    }
    const observedOhpm = ohpmCandidates.filter((c) => c.status === "observed");
    const hasError =
      npm.status.startsWith("error:") ||
      ohpmCandidates.some((c) => c.status.startsWith("error:"));
    const classification =
      observedOhpm.length > 0
        ? "ohpm-release-candidate"
        : hasError
          ? "lookup-error"
          : "no-same-name-ohpm-observed";
    return {
      npm,
      category: seed.category,
      ohpmCandidates,
      classification,
      reviewState: "candidate",
      evidenceNote:
        "Auto-collected public registry metadata only. Does not establish API equivalence, runtime compatibility, or absence of a HarmonyOS port.",
    };
  });

  entries.sort((a, b) => a.npm.name.localeCompare(b.npm.name));

  const categories = {};
  for (const entry of entries) {
    if (!categories[entry.category]) {
      categories[entry.category] = {
        total: 0,
        ohpmCandidateObserved: 0,
        noSameNameOhpmObserved: 0,
        lookupError: 0,
      };
    }
    const bucket = categories[entry.category];
    bucket.total++;
    if (entry.classification === "ohpm-release-candidate") {
      bucket.ohpmCandidateObserved++;
    } else if (entry.classification === "no-same-name-ohpm-observed") {
      bucket.noSameNameOhpmObserved++;
    } else {
      bucket.lookupError++;
    }
  }

  const orderedCategories = Object.fromEntries(
    Object.entries(categories).sort(([a], [b]) => a.localeCompare(b)),
  );

  return {
    schemaVersion: "0.1.0",
    generatedAt: opts.observedAt,
    mode: opts.offlineDir ? "offline-fixtures" : "public-registry-metadata",
    summary: {
      totalSeeds: entries.length,
      npmObserved: entries.filter((e) => e.npm.status === "observed").length,
      npmNotFound: entries.filter((e) => e.npm.status === "not-found").length,
      ohpmCandidateObserved: entries.filter(
        (e) => e.classification === "ohpm-release-candidate",
      ).length,
      noSameNameOhpmObserved: entries.filter(
        (e) => e.classification === "no-same-name-ohpm-observed",
      ).length,
      lookupErrors: entries.filter((e) => e.classification === "lookup-error").length,
      reviewedMappings: 0,
      categories: orderedCategories,
    },
    entries,
  };
}

function parseArgs(argv) {
  const args = {
    input: "fixtures/developer/legacy-data/seed-packages.json",
    output: "fixtures/developer/legacy-data/ohpm-npm-sample-index.json",
    concurrency: 6,
    timeoutMs: 8000,
    offlineDir: null,
    observedAt: null,
  };
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (!value) throw new Error(`Missing value for ${flag}`);
    if (flag === "--input") args.input = value;
    else if (flag === "--output") args.output = value;
    else if (flag === "--offline-dir") args.offlineDir = value;
    else if (flag === "--observed-at") args.observedAt = value;
    else if (flag === "--concurrency") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > 12) {
        throw new Error("--concurrency must be an integer between 1 and 12");
      }
      args.concurrency = n;
    } else if (flag === "--timeout-ms") {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1000 || n > 30000) {
        throw new Error("--timeout-ms must be an integer between 1000 and 30000");
      }
      args.timeoutMs = n;
    } else {
      throw new Error(`Unknown flag: ${flag}`);
    }
  }
  return args;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = parseArgs(process.argv.slice(2));
  const seedRaw = JSON.parse(await readFile(args.input, "utf8"));
  const catalog = await buildCatalog(seedRaw, {
    concurrency: args.concurrency,
    timeoutMs: args.timeoutMs,
    offlineDir: args.offlineDir,
    observedAt: args.observedAt ?? undefined,
  });
  await writeFile(args.output, JSON.stringify(catalog, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(catalog.summary, null, 2));
}
