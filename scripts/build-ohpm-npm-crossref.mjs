#!/usr/bin/env node
/**
 * Tier-1 full-registry OHPM (5,311 packages) cross-reference & classification.
 *
 * Reads data/catalog/ohpm-registry-index.json (no scripts executed, no installs).
 * Produces data/catalog/ohpm-npm-crossref.json covering ALL discovered OHPM
 * packages with:
 *   - normalized repository keys
 *   - license categories
 *   - candidate npm upstream name hypotheses (candidate-only, never verified)
 *   - Tier-2 compile-probe eligibility classification
 *   - optional bounded npm registry existence check (`--verify-npm`)
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_INPUT = resolve(ROOT, "data/catalog/ohpm-registry-index.json");
const DEFAULT_OUTPUT = resolve(ROOT, "data/catalog/ohpm-npm-crossref.json");
const NPM_REGISTRY = "https://registry.npmjs.org";

const COMMERCIAL_OR_PLATFORM_SCOPES = new Set([
  "cashier_alipay",
  "amap",
  "bdmap",
  "hw-agconnect",
  "nimsdk",
  "polyvharmony",
  "star_union",
  "hmscore",
  "hms",
  "alipay",
  "wechat",
  "qq",
  "umeng",
  "jiguang",
  "getui",
  "rongcloud",
  "easemob",
  "tencentcloud",
  "volcengine",
  "bytedance",
  "sensorsdata",
  "growingio",
]);

const TEST_TOOLING_NAMES = new Set([
  "@ohos/hypium",
  "@ohos/hamock",
  "@ohos/uitest",
]);

const UI_KEYWORDS_RE =
  /(?:^|[-_/])(ui|dialog|toast|picker|calendar|chart|lottie|anim(?:ation)?|refresh|swiper|banner|icon|button|tab(?:bar)?|menu|nav(?:bar|igation)?|avatar|image(?:knife|picker|view)?|video(?:player|editor)?|player|camera|map|pay|login|auth|push|share|webview|skeleton|popup|modal|sheet|drawer|badge|stepper|slider|carousel|waterfall|marquee|keyboard|editor|markdownview|pdfview|progressbar|loading)(?:$|[-_/])/i;

export function normalizeRepoKey(raw) {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .replace(/^git\+/, "")
    .replace(/\.git$/, "")
    .replace(/\/+$/, "");
  const m = cleaned.match(
    /https?:\/\/(github\.com|gitcode\.com|gitee\.com|gitlab\.com)\/([^/\s]+)\/([^/\s#?]+)/i,
  );
  if (!m) return null;
  const host = m[1].toLowerCase().replace(/\.com$/, "");
  return `${host}:${m[2].toLowerCase()}/${m[3].toLowerCase()}`;
}

export function classifyLicense(raw) {
  if (!raw || typeof raw !== "string") return "unknown";
  const lic = raw.trim().toLowerCase();
  if (!lic || lic === "unspecified" || lic === "unknown" || lic === "none")
    return "unknown";
  if (/proprietary|commercial|private|unlicensed|all rights reserved/.test(lic))
    return "proprietary";
  if (/\b(agpl|gpl|lgpl|mpl|epl|eupl)\b/.test(lic)) return "copyleft";
  if (
    /\b(mit|apache|bsd|isc|0bsd|unlicense|cc0|zlib|mulan|wtfpl|artistic)\b/.test(
      lic,
    )
  )
    return "permissive";
  return "other";
}

export function deriveNpmCandidate(pkg) {
  if (pkg.name.startsWith("@types/")) {
    return { name: pkg.name, rule: "types-mirror" };
  }
  if (pkg.packageType === "WHITELIST") {
    return { name: pkg.name, rule: "whitelist-exact" };
  }
  if (!pkg.org) {
    return { name: pkg.name, rule: "unscoped-exact" };
  }
  if (pkg.org === "ohos") {
    const bare = pkg.name.slice("@ohos/".length);
    return {
      name: bare.replaceAll("_", "-"),
      rule: "ohos-scoped-strip",
    };
  }
  if (
    [
      "babel",
      "msgpack",
      "js-joda",
      "bufbuild",
      "zxing",
      "inversifyjs",
      "fortanix",
      "f-fjs",
    ].includes(pkg.org)
  ) {
    return { name: pkg.name, rule: "scoped-exact" };
  }
  return null;
}

export function classifyTier(pkg, licenseCategory) {
  const name = pkg.name.toLowerCase();
  if (name.startsWith("@types/")) return "types-package";
  if (TEST_TOOLING_NAMES.has(name)) return "test-tooling";
  if (
    (pkg.org && COMMERCIAL_OR_PLATFORM_SCOPES.has(pkg.org.toLowerCase())) ||
    licenseCategory === "proprietary" ||
    /wechat_open_sdk|alipay|cashiersdk|open_sdk|hms_sdk/.test(name)
  ) {
    return "commercial-or-platform-sdk";
  }
  if (UI_KEYWORDS_RE.test(name)) return "ui-or-media-component";
  if (
    pkg.packageType === "WHITELIST" ||
    pkg.org === "ohos" ||
    pkg.org === "ohos-rs" ||
    (!pkg.org && (pkg.downloads ?? 0) >= 200)
  ) {
    return "tier2-compile-candidate";
  }
  return "metadata-only";
}

async function checkNpmPackage(name, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const encoded = name.startsWith("@")
      ? `@${encodeURIComponent(name.slice(1).split("/")[0])}%2F${encodeURIComponent(name.slice(1).split("/")[1])}`
      : encodeURIComponent(name);
    const res = await fetch(`${NPM_REGISTRY}/${encoded}/latest`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (res.status === 404)
      return { exists: false, version: null, status: 404 };
    if (!res.ok) return { exists: null, version: null, status: res.status };
    const data = await res.json();
    const version =
      typeof data?.version === "string" ? data.version.slice(0, 64) : null;
    const license =
      typeof data?.license === "string" ? data.license.slice(0, 64) : null;
    const repo =
      typeof data?.repository === "string"
        ? data.repository
        : typeof data?.repository?.url === "string"
          ? data.repository.url
          : null;
    return {
      exists: true,
      version,
      license,
      repoKey: normalizeRepoKey(repo),
      status: 200,
    };
  } catch {
    return { exists: null, version: null, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

async function runBounded(items, concurrency, fn) {
  const results = new Map();
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = items[index++];
      results.set(current, await fn(current));
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

export function buildCrossref(registryIndex, npmChecks = new Map()) {
  const tierCounts = {};
  const licenseCounts = {};
  const matchRuleCounts = {};
  let repoCount = 0;
  let npmConfirmedCount = 0;
  let repoMatchedNpmCount = 0;
  let hasDepsCount = 0;

  const entries = registryIndex.packages
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((pkg) => {
      const repoKey = normalizeRepoKey(pkg.repository);
      if (repoKey) repoCount++;
      const licenseCategory = classifyLicense(pkg.license);
      licenseCounts[licenseCategory] =
        (licenseCounts[licenseCategory] ?? 0) + 1;
      const tier = classifyTier(pkg, licenseCategory);
      tierCounts[tier] = (tierCounts[tier] ?? 0) + 1;
      const depCount = Array.isArray(pkg.dependencies)
        ? pkg.dependencies.length
        : 0;
      if (depCount > 0) hasDepsCount++;
      const candidate = deriveNpmCandidate(pkg);
      let npmMatch = null;
      if (candidate) {
        matchRuleCounts[candidate.rule] =
          (matchRuleCounts[candidate.rule] ?? 0) + 1;
        const checked = npmChecks.get(candidate.name);
        const repoMatches = Boolean(
          repoKey && checked?.repoKey && repoKey === checked.repoKey,
        );
        if (checked?.exists === true) npmConfirmedCount++;
        if (repoMatches) repoMatchedNpmCount++;
        npmMatch = {
          name: candidate.name,
          rule: candidate.rule,
          npmExists: checked ? checked.exists : null,
          npmLatestVersion: checked?.version ?? null,
          repoMatches,
          reviewState: "candidate",
        };
      }
      return {
        name: pkg.name,
        org: pkg.org ?? null,
        packageType: pkg.packageType,
        version: pkg.version ?? null,
        downloads: pkg.downloads ?? null,
        dependentsCount: pkg.dependentsCount ?? null,
        license: pkg.license ?? null,
        licenseCategory,
        repoKey,
        depCount,
        tier,
        npmCandidate: npmMatch,
      };
    });

  return {
    schemaVersion: "0.1.0",
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    source: {
      registryIndex: "data/catalog/ohpm-registry-index.json",
      registryGeneratedAt: registryIndex.generatedAt,
      totalPackages: registryIndex.packages.length,
    },
    summary: {
      totalPackages: entries.length,
      withNormalizedRepo: repoCount,
      withDeclaredDependencies: hasDepsCount,
      npmExistenceChecked: npmChecks.size,
      npmExistenceConfirmed: npmConfirmedCount,
      repoMatchedNpm: repoMatchedNpmCount,
      reviewedMappings: 0,
      byTier: Object.fromEntries(
        Object.entries(tierCounts).sort(([a], [b]) => a.localeCompare(b)),
      ),
      byLicenseCategory: Object.fromEntries(
        Object.entries(licenseCounts).sort(([a], [b]) => a.localeCompare(b)),
      ),
      byNpmCandidateRule: Object.fromEntries(
        Object.entries(matchRuleCounts).sort(([a], [b]) => a.localeCompare(b)),
      ),
    },
    entries,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const verifyNpm = args.includes("--verify-npm");
  const maxNpmIdx = args.indexOf("--max-npm");
  const maxNpm =
    maxNpmIdx >= 0 && args[maxNpmIdx + 1] ? Number(args[maxNpmIdx + 1]) : 400;

  const raw = await readFile(DEFAULT_INPUT, "utf8");
  const registryIndex = JSON.parse(raw);

  let npmChecks = new Map();
  if (verifyNpm) {
    // Prioritize WHITELIST, then top tier2-compile-candidate by downloads.
    const candidates = registryIndex.packages
      .map((pkg) => ({
        pkg,
        tier: classifyTier(pkg, classifyLicense(pkg.license)),
        cand: deriveNpmCandidate(pkg),
      }))
      .filter((x) => x.cand && x.tier === "tier2-compile-candidate")
      .sort(
        (a, b) =>
          (a.pkg.packageType === "WHITELIST" ? 0 : 1) -
            (b.pkg.packageType === "WHITELIST" ? 0 : 1) ||
          (b.pkg.downloads ?? -1) - (a.pkg.downloads ?? -1),
      );
    const uniqueNames = [];
    const seen = new Set();
    for (const c of candidates) {
      if (!seen.has(c.cand.name)) {
        seen.add(c.cand.name);
        uniqueNames.push(c.cand.name);
      }
      if (uniqueNames.length >= maxNpm) break;
    }
    console.log(
      `Checking npm registry existence for ${uniqueNames.length} prioritized Tier-2 candidates...`,
    );
    npmChecks = await runBounded(uniqueNames, 12, checkNpmPackage);
  }

  const crossref = buildCrossref(registryIndex, npmChecks);
  const text = JSON.stringify(crossref, null, 2) + "\n";
  await writeFile(DEFAULT_OUTPUT, text, "utf8");
  console.log(
    `Wrote ${DEFAULT_OUTPUT} (${Buffer.byteLength(text, "utf8")} bytes)`,
  );
  console.log(JSON.stringify(crossref.summary, null, 2));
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
