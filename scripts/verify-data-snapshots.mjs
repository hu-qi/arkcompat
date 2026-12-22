import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import {
  apiRuleSnapshotByteLimit,
  evaluateApiRules,
} from "../packages/core/dist/index.js";
import {
  exportKnowledge,
  importKnowledge,
  isKnowledgeTimestamp,
  knowledgeSnapshotByteLimit,
} from "../packages/knowledge/dist/index.js";
import { exactVersion } from "../packages/knowledge/dist/validation.js";

const { satisfies } = createRequire(
  new URL("../packages/knowledge/package.json", import.meta.url),
)("semver");

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const kinds = ["knowledge", "rules"];
const target = {
  os: "HarmonyOS",
  release: "6.0.0",
  runtime: "arkts",
  apiLevel: 20,
};

function read(root, path, limit) {
  const full = join(root, path);
  try {
    const stat = lstatSync(full);
    if (!stat.isFile() || stat.size > limit || realpathSync(full) !== full)
      throw new Error();
    const bytes = readFileSync(full);
    if (bytes.length > limit) throw new Error();
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    throw new Error(`Cannot read bounded regular data file: ${path}`);
  }
}

function inventory(root) {
  const items = [];
  for (const kind of kinds) {
    const entries = readdirSync(join(root, "data", kind), {
      withFileTypes: true,
    });
    for (const entry of entries) {
      if (entry.isDirectory())
        throw new Error(
          "Snapshot inventory mismatch: nested directories are not supported.",
        );
      if (entry.name.endsWith(".json")) {
        items.push({ kind, path: `data/${kind}/${entry.name}` });
      }
    }
  }
  items.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return items;
}

function verifyOhpmTarget(record) {
  if (record.availability !== "ohpm-release") return;
  const origin = "https://ohpm.openharmony.cn/";
  const detail = origin + "ohpmweb/registry/oh-package/openapi/v1/detail/";
  const sources = record.provenance.filter((p) => p.url.startsWith(origin));
  const source = sources[0];
  if (
    record.target?.registry !== "ohpm" ||
    sources.length !== 1 ||
    source.url !== detail + encodeURIComponent(record.target.name) ||
    !exactVersion(source.sourceVersion) ||
    !satisfies(source.sourceVersion, record.target.versionRange)
  )
    throw new Error("Bundled OHPM target identity mismatch.");
}

export function verifySnapshots(root) {
  const entries = inventory(root);
  if (!kinds.every((kind) => entries.some((entry) => entry.kind === kind)))
    throw new Error("Missing required data/rules or data/knowledge JSON.");

  let reviewedMappings = 0;
  let candidateRecords = 0;
  const checks = entries.map((entry) => {
    const text = read(
      root,
      entry.path,
      entry.kind === "knowledge"
        ? knowledgeSnapshotByteLimit
        : apiRuleSnapshotByteLimit,
    );
    const sha256 = digest(text);
    if (entry.kind === "knowledge") {
      const data = importKnowledge(text);
      for (const record of data.records) {
        if (record.review.state === "reviewed") reviewedMappings++;
        else candidateRecords++;
        verifyOhpmTarget(record);
        const registry = "https://registry.npmjs.org/";
        const sources = record.provenance.filter((p) =>
          p.url.startsWith(registry),
        );
        const source = sources[0];
        if (
          sources.length !== 1 ||
          !exactVersion(source.sourceVersion) ||
          !satisfies(source.sourceVersion, record.source.versionRange) ||
          source.url !==
            registry +
              encodeURIComponent(record.source.name) +
              "/" +
              source.sourceVersion
        )
          throw new Error("Bundled npm source identity mismatch.");
      }
      const canonical = exportKnowledge(data);
      if (canonical !== exportKnowledge(importKnowledge(canonical)))
        throw new Error("Knowledge canonical round-trip mismatch.");
      return {
        kind: entry.kind,
        path: entry.path,
        sha256,
        snapshotId: data.snapshotId,
        count: data.records.length,
        canonicalSha256: digest(canonical),
        canonicalRoundTrip: true,
        candidateRecords: data.records.filter(
          (r) => r.review.state === "candidate",
        ).length,
        reviewedMappings: data.records.filter(
          (r) => r.review.state === "reviewed",
        ).length,
      };
    }
    const evaluation = evaluateApiRules({ target, apiUsages: [] }, text);
    const data = JSON.parse(text);
    if (!isKnowledgeTimestamp(data.generatedAt))
      throw new Error("Invalid rule timestamp.");
    return {
      kind: entry.kind,
      path: entry.path,
      sha256,
      snapshotId: evaluation.snapshot.id,
      count: data.rules.length,
      evidence: evaluation.evidence,
    };
  });
  return {
    assessment: "schema-and-provenance-validated",
    snapshots: checks.length,
    reviewedMappings,
    candidateRecords,
    checks,
  };
}

try {
  if (process.argv.length !== 3)
    throw new Error(
      "Usage: node scripts/verify-data-snapshots.mjs <project-root>",
    );
  const root = realpathSync(process.argv[2]);
  process.stdout.write(JSON.stringify(verifySnapshots(root), null, 2) + "\n");
} catch (error) {
  const message =
    error instanceof Error &&
    !(error instanceof SyntaxError) &&
    !Object.hasOwn(error, "code")
      ? error.message
      : "Unavailable or malformed snapshot inventory.";
  process.stderr.write(`Data snapshot gate failed: ${message}\n`);
  process.exitCode = 1;
}
