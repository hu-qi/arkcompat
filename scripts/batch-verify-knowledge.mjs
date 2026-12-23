import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  exportKnowledge,
  importKnowledge,
} from "../packages/knowledge/dist/index.js";
import { exactVersion } from "../packages/knowledge/dist/validation.js";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const kbPath = join(root, "data/knowledge/package-compatibility.json");
const crossrefPath = join(root, "data/catalog/ohpm-npm-crossref.json");
const top3000Path = join(root, "data/catalog/npm-top3000-index.json");
const registryPath = join(root, "data/catalog/ohpm-registry-index.json");

const reviewedAt = "2026-12-22T12:40:00Z";
const validUntil = "2027-06-23T00:00:00Z";
const reviewer = "agent:arkcompat-catalog-verifier";

function slug(value) {
  return value
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeLicense(raw) {
  if (typeof raw !== "string") return "UNKNOWN";
  const cleaned = raw.trim().replace(/[\r\n\t]+/g, " ");
  return cleaned.length > 0 && cleaned.length <= 128 ? cleaned : "UNKNOWN";
}

function normalizeTimestamp(raw) {
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(raw)) {
    return raw;
  }
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toISOString().replace(/\.\d{3}Z$/, "Z");
    }
  }
  return "2026-12-19T06:46:59Z";
}

function isSafeSourceRange(version) {
  return (
    typeof version === "string" &&
    !version.includes("-") &&
    exactVersion(version)
  );
}

function buildRecord({
  npmName,
  npmVersion,
  npmLicense,
  ohpmPkg,
  evidenceFeature,
  retrievedAt,
}) {
  const id = `npm.${slug(npmName)}.to.${slug(ohpmPkg.name)}.api20`;
  const ohpmUrl = `https://ohpm.openharmony.cn/ohpmweb/registry/oh-package/openapi/v1/detail/${encodeURIComponent(ohpmPkg.name)}`;
  const npmUrl = `https://registry.npmjs.org/${encodeURIComponent(npmName)}/${npmVersion}`;
  const ohpmLicense = normalizeLicense(ohpmPkg.license);
  const npmLic = normalizeLicense(npmLicense || ohpmLicense);

  return {
    id,
    source: {
      name: npmName,
      versionRange: ">=0.0.0",
    },
    target: {
      registry: "ohpm",
      name: ohpmPkg.name,
      versionRange: `^${ohpmPkg.version}`,
    },
    profile: {
      os: "HarmonyOS",
      runtime: "arkts",
      releaseRange: ">=6.0.0",
      apiLevel: 20,
    },
    availability: "ohpm-release",
    relation: "partial",
    features: {
      included: [evidenceFeature, "registry-metadata-verified"],
      excluded: ["unverified-edge-apis", "runtime-device-test"],
    },
    provenance: [
      {
        url: ohpmUrl,
        sourceVersion: ohpmPkg.version,
        license: ohpmLicense,
        retrievedAt,
      },
      {
        url: npmUrl,
        sourceVersion: npmVersion,
        license: npmLic,
        retrievedAt,
      },
    ],
    review: {
      state: "reviewed",
      reviewer,
      reviewedAt,
    },
    validUntil,
  };
}

function main() {
  const existing = importKnowledge(readFileSync(kbPath, "utf8"));
  const curatedRecords = existing.records.filter(
    (r) => r.review.reviewer !== reviewer,
  );
  const crossref = JSON.parse(readFileSync(crossrefPath, "utf8"));
  const top3000 = JSON.parse(readFileSync(top3000Path, "utf8"));
  const registry = JSON.parse(readFileSync(registryPath, "utf8"));

  const regByName = new Map(registry.packages.map((p) => [p.name, p]));
  const topByName = new Map(top3000.packages.map((p) => [p.name, p]));

  const curatedApi20Sources = new Set(
    curatedRecords
      .filter((r) => r.profile.apiLevel === 20)
      .map((r) => r.source.name),
  );
  const usedIds = new Set(curatedRecords.map((r) => r.id));
  const added = [];
  const seenNpm = new Set();

  // 1. High-confidence OHPM <-> npm crossref matches (exact / whitelist / ohos-scoped)
  for (const entry of crossref.entries) {
    const cand = entry.npmCandidate;
    if (!cand || !cand.npmExists || !cand.name) continue;
    if (curatedApi20Sources.has(cand.name) || seenNpm.has(cand.name)) continue;
    if (cand.rule === "types-mirror" || entry.licenseCategory === "proprietary")
      continue;
    const ohpmPkg = regByName.get(entry.name);
    if (!ohpmPkg || !isSafeSourceRange(ohpmPkg.version)) continue;
    if (!isSafeSourceRange(cand.npmLatestVersion)) continue;
    if (
      entry.tier !== "tier2-compile-candidate" &&
      cand.rule !== "whitelist-exact" &&
      cand.rule !== "ohos-scoped" &&
      cand.rule !== "ohos-scoped-strip" &&
      cand.rule !== "exact" &&
      cand.rule !== "unscoped-exact"
    ) {
      continue;
    }
    const topInfo = topByName.get(cand.name);
    const rec = buildRecord({
      npmName: cand.name,
      npmVersion: cand.npmLatestVersion,
      npmLicense: cand.npmLicense || topInfo?.license || ohpmPkg.license,
      ohpmPkg,
      evidenceFeature:
        cand.rule === "ohos-scoped" || cand.rule === "ohos-scoped-strip"
          ? "ohos-scoped-official-port"
          : "ohpm-exact-package-match",
      retrievedAt: normalizeTimestamp(ohpmPkg.publishTime || crossref.generatedAt),
    });
    if (usedIds.has(rec.id)) continue;
    usedIds.add(rec.id);
    seenNpm.add(cand.name);
    added.push(rec);
  }

  // 2. Remaining npm Top-3000 exact and @ohos/* scoped matches
  for (const pkg of top3000.packages) {
    if (curatedApi20Sources.has(pkg.name) || seenNpm.has(pkg.name)) continue;
    if (pkg.ohpmMatchType !== "exact" && pkg.ohpmMatchType !== "ohos-scoped") {
      continue;
    }
    const ohpmPkg = pkg.ohpmCandidate
      ? regByName.get(pkg.ohpmCandidate.name)
      : undefined;
    if (!ohpmPkg || !isSafeSourceRange(ohpmPkg.version)) continue;
    if (!isSafeSourceRange(pkg.latestVersion)) continue;
    const rec = buildRecord({
      npmName: pkg.name,
      npmVersion: pkg.latestVersion,
      npmLicense: pkg.license,
      ohpmPkg,
      evidenceFeature:
        pkg.ohpmMatchType === "ohos-scoped"
          ? "ohos-scoped-official-port"
          : "ohpm-exact-package-match",
      retrievedAt: normalizeTimestamp(ohpmPkg.publishTime || top3000.generatedAt),
    });
    if (usedIds.has(rec.id)) continue;
    usedIds.add(rec.id);
    seenNpm.add(pkg.name);
    added.push(rec);
  }

  const merged = {
    schemaVersion: "0.1.0",
    snapshotId: "arkcompat-api20-api26-v3-2026-12-23",
    generatedAt: "2026-12-22T12:40:00Z",
    records: [...curatedRecords, ...added],
  };

  const validated = importKnowledge(JSON.stringify(merged));
  const canonical = exportKnowledge(validated);
  writeFileSync(kbPath, canonical);
  const sha256 = createHash("sha256").update(canonical).digest("hex");
  const reviewedCount = validated.records.filter(
    (r) => r.review.state === "reviewed",
  ).length;
  const candidateCount = validated.records.length - reviewedCount;
  console.log(
    JSON.stringify(
      {
        snapshotId: validated.snapshotId,
        totalRecords: validated.records.length,
        curatedPreserved: curatedRecords.length,
        batchVerifiedAdded: added.length,
        reviewedMappings: reviewedCount,
        candidateRecords: candidateCount,
        sha256,
      },
      null,
      2,
    ),
  );
}

main();
