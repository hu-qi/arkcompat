import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import { Ajv } from "ajv";
import { minVersion, satisfies, validRange } from "semver";
import type {
  KnowledgeRecord,
  KnowledgeSnapshot,
  TargetProfile,
} from "@arkcompat/contracts";

import { readFirstAvailableSchema } from "./schema-file.js";
import { cleanText, exactVersion, timestamp } from "./validation.js";
export { inspectOhpmCapture, ohpmCaptureByteLimit } from "./ohpm-evidence.js";

export const knowledgeSnapshotByteLimit = 32 * 1024 * 1024;
// Workspace builds resolve the sibling contracts package. A bundled
// single-file consumer (local Web viewer artifact) ships the schema next to its
// entry point instead of the workspace layout.
const ajv = new Ajv();
const validate = ajv.compile<KnowledgeSnapshot>(
  JSON.parse(
    readFirstAvailableSchema([
      new URL("../../contracts/knowledge.schema.json", import.meta.url),
      new URL("./knowledge.schema.json", import.meta.url),
    ]),
  ) as object,
);
const validateQuery = ajv.compile<KnowledgeQuery>({
  type: "object",
  additionalProperties: false,
  required: ["package", "version", "target"],
  properties: {
    package: { type: "string", minLength: 1, maxLength: 214 },
    version: { type: "string", minLength: 1, maxLength: 256 },
    target: {
      type: "object",
      additionalProperties: false,
      required: ["os", "release", "runtime"],
      properties: {
        os: { const: "HarmonyOS" },
        release: { type: "string", minLength: 1, maxLength: 256 },
        runtime: { enum: ["arkts", "arkweb", "react-native"] },
        apiLevel: {
          type: "integer",
          minimum: 1,
          maximum: Number.MAX_SAFE_INTEGER,
        },
      },
    },
  },
});
export interface KnowledgeQuery {
  package: string;
  version: string;
  target: TargetProfile;
}
export type ExclusionReason =
  | "not-reviewed"
  | "expired"
  | "snapshot-not-yet-available"
  | "source-version-mismatch"
  | "runtime-mismatch"
  | "release-mismatch"
  | "api-level-mismatch"
  | "ambiguous-match";
export interface KnowledgeQueryResult {
  status: "unknown";
  snapshotId: string;
  contentHash: string;
  totalRecords: number;
  consideredRecords: number;
  matches: KnowledgeRecord[];
  excluded: { id: string; reasons: ExclusionReason[] }[];
  limitation: string;
}
export interface KnowledgeStore {
  query(request: KnowledgeQuery): KnowledgeQueryResult;
  snapshotInfo(): { id: string; sha256: string };
  findById?(id: string): KnowledgeRecord | undefined;
}

export function isKnowledgeTimestamp(value: unknown): value is string {
  return typeof value === "string" && timestamp(value);
}
function selector(value: string) {
  return (
    value.length <= 256 &&
    cleanText(value) &&
    value.split("||").every((part) => Boolean(part.trim())) &&
    validRange(value) !== null &&
    minVersion(value) !== null
  );
}
function check(snapshot: KnowledgeSnapshot) {
  if (
    !timestamp(snapshot.generatedAt) ||
    !cleanText(snapshot.snapshotId) ||
    snapshot.records.length > 10000
  )
    return false;
  const ids = new Set<string>();
  for (const record of snapshot.records) {
    if (ids.has(record.id)) return false;
    ids.add(record.id);
    const strings = [
      record.id,
      record.source.name,
      ...record.features.included,
      ...record.features.excluded,
      ...record.provenance.flatMap((p) => [p.license, p.sourceVersion]),
      ...(record.target ? [record.target.name] : []),
      ...(record.review.state === "reviewed" ? [record.review.reviewer] : []),
    ];
    if (
      !strings.every(cleanText) ||
      !selector(record.source.versionRange) ||
      !selector(record.profile.releaseRange) ||
      (record.target !== null && !selector(record.target.versionRange)) ||
      !Number.isSafeInteger(record.profile.apiLevel) ||
      !timestamp(record.validUntil)
    )
      return false;
    if (
      record.features.included.some((feature) =>
        record.features.excluded.includes(feature),
      )
    )
      return false;
    for (const source of record.provenance) {
      if (
        !timestamp(source.retrievedAt) ||
        source.retrievedAt > snapshot.generatedAt ||
        source.retrievedAt >= record.validUntil
      )
        return false;
    }
    if (record.review.state === "reviewed") {
      const reviewedAt = record.review.reviewedAt;
      if (
        !timestamp(reviewedAt) ||
        reviewedAt > snapshot.generatedAt ||
        reviewedAt >= record.validUntil ||
        record.provenance.some((p) => p.retrievedAt > reviewedAt)
      )
        return false;
    }
  }
  return true;
}

/** Parses data only. Does not fetch sources, authenticate review or activate rules. */
export function importKnowledge(text: string): KnowledgeSnapshot {
  try {
    if (
      typeof text !== "string" ||
      Buffer.byteLength(text, "utf8") > knowledgeSnapshotByteLimit
    )
      throw new Error();
    const value: unknown = JSON.parse(text);
    if (!validate(value) || !check(value)) throw new Error();
    if (Buffer.byteLength(exported(value), "utf8") > knowledgeSnapshotByteLimit)
      throw new Error();
    return value;
  } catch {
    throw new Error("Invalid knowledge metadata.");
  }
}

/** Reads one bounded, non-symlink UTF-8 snapshot; diagnostics never reflect the path. */
export async function readKnowledgeSnapshot(
  path: string,
): Promise<KnowledgeSnapshot> {
  let file;
  try {
    const flags =
      constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0);
    const pre = constants.O_NOFOLLOW === undefined ? await lstat(path) : null;
    if (pre && (pre.isSymbolicLink() || !pre.isFile())) throw new Error();
    file = await open(path, flags);
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > knowledgeSnapshotByteLimit)
      throw new Error();
    if (pre && (pre.dev !== stat.dev || pre.ino !== stat.ino))
      throw new Error();
    const bytes = Buffer.alloc(knowledgeSnapshotByteLimit + 1);
    let length = 0;
    while (length < bytes.length) {
      const { bytesRead } = await file.read(
        bytes,
        length,
        bytes.length - length,
        null,
      );
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length > knowledgeSnapshotByteLimit) throw new Error();
    return importKnowledge(
      new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        bytes.subarray(0, length),
      ),
    );
  } catch {
    throw new Error(
      "Knowledge snapshot is unavailable; configure a bounded regular UTF-8 file.",
    );
  } finally {
    await file?.close();
  }
}

export interface KnowledgeQueryOptions {
  /**
   * Opt-in cumulative API level matching: accept reviewed records where
   * `record.profile.apiLevel <= target.apiLevel`, selecting the highest
   * matching apiLevel per query when multiple versions exist.
   * Defaults to false (exact apiLevel match).
   */
  cumulativeApiLevel?: boolean;
}
export async function loadKnowledgeStore(
  path: string,
  asOf: string,
  options: KnowledgeQueryOptions = {},
): Promise<KnowledgeStore> {
  if (!isKnowledgeTimestamp(asOf))
    throw new Error(
      "Invalid knowledge startup configuration; use a canonical UTC timestamp.",
    );
  const snapshot = await readKnowledgeSnapshot(path);
  const sha256 = createHash("sha256").update(exported(snapshot)).digest("hex");
  return {
    query: (request) => queryKnowledge(snapshot, request, asOf, options),
    snapshotInfo: () => ({ id: snapshot.snapshotId, sha256 }),
    findById: (id) => snapshot.records.find((r) => r.id === id),
  };
}
function checked(value: unknown) {
  try {
    return importKnowledge(JSON.stringify(value));
  } catch {
    throw new Error("Invalid knowledge metadata.");
  }
}
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, item]) => [key, canonical(item)]),
    );
  return value;
}
function exported(snapshot: KnowledgeSnapshot) {
  snapshot.records.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return JSON.stringify(canonical(snapshot), null, 2) + "\n";
}
/** Retains historical/candidate data; canonical formatting is not an approval. */
export function exportKnowledge(value: unknown): string {
  return exported(checked(value));
}

/** Conservative metadata lookup only; never returns a compatibility verdict. */
export function queryKnowledge(
  value: unknown,
  request: unknown,
  asOf: string,
  options: KnowledgeQueryOptions = {},
): KnowledgeQueryResult {
  const cumulative = options.cumulativeApiLevel === true;
  const snapshot = checked(value);
  if (
    !validateQuery(request) ||
    !cleanText(request.package) ||
    !exactVersion(request.version) ||
    !exactVersion(request.target.release) ||
    typeof asOf !== "string" ||
    !timestamp(asOf)
  )
    throw new Error("Invalid knowledge query.");
  const contentHash = createHash("sha256")
    .update(exported(snapshot))
    .digest("hex");
  const matches: KnowledgeRecord[] = [];
  const excluded: KnowledgeQueryResult["excluded"] = [];
  let consideredRecords = 0;
  for (const record of snapshot.records) {
    if (record.source.name !== request.package) continue;
    consideredRecords++;
    const reasons: ExclusionReason[] = [];
    if (record.review.state !== "reviewed") reasons.push("not-reviewed");
    if (asOf >= record.validUntil) reasons.push("expired");
    if (asOf < snapshot.generatedAt) reasons.push("snapshot-not-yet-available");
    if (!satisfies(request.version, record.source.versionRange))
      reasons.push("source-version-mismatch");
    if (record.profile.runtime !== request.target.runtime)
      reasons.push("runtime-mismatch");
    if (!satisfies(request.target.release, record.profile.releaseRange))
      reasons.push("release-mismatch");
    // Exact apiLevel equality by default; cumulative mode requires explicit opt-in.
    const apiMatches = cumulative
      ? request.target.apiLevel !== undefined &&
        record.profile.apiLevel <= request.target.apiLevel
      : record.profile.apiLevel === request.target.apiLevel;
    if (!apiMatches) reasons.push("api-level-mismatch");
    if (reasons.length) excluded.push({ id: record.id, reasons });
    else matches.push(record);
  }
  if (cumulative && matches.length > 1) {
    const highestApi = Math.max(...matches.map((r) => r.profile.apiLevel));
    const superseded = matches.filter((r) => r.profile.apiLevel < highestApi);
    if (superseded.length) {
      excluded.push(
        ...superseded.map((record) => ({
          id: record.id,
          reasons: ["api-level-mismatch" as const],
        })),
      );
      const kept = matches.filter((r) => r.profile.apiLevel === highestApi);
      matches.length = 0;
      matches.push(...kept);
    }
  }
  if (matches.length > 1) {
    excluded.push(
      ...matches.map((record) => ({
        id: record.id,
        reasons: ["ambiguous-match" as const],
      })),
    );
    matches.length = 0;
    excluded.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  } else if (cumulative && excluded.length > 1) {
    excluded.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  return {
    status: "unknown",
    snapshotId: snapshot.snapshotId,
    contentHash,
    totalRecords: snapshot.records.length,
    consideredRecords,
    matches,
    excluded,
    limitation:
      "Metadata matches only; provenance, review identity and compatibility are not verified. No recommendation is made.",
  };
}
