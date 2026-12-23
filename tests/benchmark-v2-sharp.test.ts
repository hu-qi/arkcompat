import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  predictMissingPorts,
  predictReplacements,
} from "../packages/evaluation/src/index.js";
import {
  exportKnowledge,
  importKnowledge,
  queryKnowledge,
} from "../packages/knowledge/src/index.js";

const v2Path = "data/knowledge/package-compatibility.json";
const asOf = (
  JSON.parse(readFileSync(v2Path, "utf8")) as { generatedAt: string }
).generatedAt;
const target = {
  os: "HarmonyOS" as const,
  release: "6.0.0",
  runtime: "arkts" as const,
  apiLevel: 20,
};

it("round-trips the developer-reviewed v2 snapshot canonically and retains candidate abstentions", () => {
  const text = readFileSync(v2Path, "utf8");
  const snapshot = importKnowledge(text);
  expect(exportKnowledge(snapshot)).toBe(text);
  expect(
    snapshot.records
      .filter((r) => r.review.state === "reviewed")
      .map((r) => r.id),
  ).toEqual(
    expect.arrayContaining([
      "npm.axios.to.ohos-axios.api20",
      "npm.crypto-js.to.ohos-crypto-js.api20",
      "npm.dayjs.pure-js.api20",
      "npm.sharp.missing-port.api20",
    ]),
  );
  expect(
    snapshot.records
      .filter((r) => r.review.state === "candidate")
      .map((r) => r.id),
  ).toEqual([
    "npm.iabtechlabtcf-core.to.gitcode-ohos-iabtcf.api20",
    "npm.zod.unknown.api20",
  ]);
});

it("classifies sharp 0.35.5 as confirmed missing-port while keeping zod and unreviewed packages unknown (#31, #29)", () => {
  const snapshotText = readFileSync(v2Path, "utf8");
  const cases = JSON.stringify({
    schemaVersion: "0.1.0",
    datasetId: "sharp-zod-regression",
    target,
    cases: [
      { id: "sharp", package: "sharp", version: "0.35.5" },
      { id: "zod", package: "zod", version: "4.6.7" },
      { id: "axios", package: "axios", version: "1.21.1" },
      { id: "dayjs", package: "dayjs", version: "1.11.13" },
      { id: "iab", package: "@iabtechlabtcf/core", version: "1.5.21" },
      { id: "unlisted", package: "some-unlisted-npm-pkg", version: "1.0.0" },
    ],
  });
  const result = predictMissingPorts(cases, snapshotText, asOf);
  expect(result.predictions).toEqual([
    { id: "sharp", actual: "positive" },
    { id: "zod", actual: "unknown" },
    { id: "axios", actual: "negative" },
    { id: "dayjs", actual: "negative" },
    { id: "iab", actual: "unknown" },
    { id: "unlisted", actual: "unknown" },
  ]);
});

it("produces verified recommendations and rejects excluded capabilities including axios legacy-cancel-token-api (#30, #28)", () => {
  const snapshotText = readFileSync(v2Path, "utf8");
  const cases = JSON.stringify({
    schemaVersion: "0.1.0",
    datasetId: "v2-replacement-regression",
    target,
    cases: [
      {
        id: "axios-get-post",
        package: "axios",
        version: "1.21.1",
        targetRegistry: "ohpm",
        targetName: "@ohos/axios",
        targetVersionRange: "2.2.15",
        requiredFeatures: ["http-get-post-requests"],
      },
      {
        id: "axios-cancel-token",
        package: "axios",
        version: "1.21.1",
        targetRegistry: "ohpm",
        targetName: "@ohos/axios",
        targetVersionRange: "2.2.15",
        requiredFeatures: ["legacy-cancel-token-api"],
      },
      {
        id: "axios-abort-signal",
        package: "axios",
        version: "1.21.1",
        targetRegistry: "ohpm",
        targetName: "@ohos/axios",
        targetVersionRange: "2.2.15",
        requiredFeatures: ["abort-signal-cancellation"],
      },
      {
        id: "axios-node-agent",
        package: "axios",
        version: "1.21.1",
        targetRegistry: "ohpm",
        targetName: "@ohos/axios",
        targetVersionRange: "2.2.15",
        requiredFeatures: ["node-http-agent-sockets"],
      },
      {
        id: "crypto-hmac",
        package: "crypto-js",
        version: "4.2.0",
        targetRegistry: "ohpm",
        targetName: "@ohos/crypto-js",
        targetVersionRange: "2.0.6",
        requiredFeatures: ["hmac-sha256"],
      },
      {
        id: "iab-candidate",
        package: "@iabtechlabtcf/core",
        version: "1.5.21",
        targetRegistry: "gitcode",
        targetName: "@ohos/ohos_iabtcf",
        targetVersionRange: "1.0.0",
        requiredFeatures: ["tc-string-codec"],
      },
    ],
  });
  const result = predictReplacements(cases, snapshotText, asOf);
  expect(result.predictions).toEqual([
    { id: "axios-get-post", actual: "positive" },
    { id: "axios-cancel-token", actual: "negative" },
    { id: "axios-abort-signal", actual: "positive" },
    { id: "axios-node-agent", actual: "negative" },
    { id: "crypto-hmac", actual: "positive" },
    { id: "iab-candidate", actual: "unknown" },
  ]);

  // Verify sharp lookup returns reviewed missing-port record directly.
  const snap = importKnowledge(snapshotText);
  const sharpLookup = queryKnowledge(
    snap,
    { package: "sharp", version: "0.35.5", target },
    asOf,
  );
  expect(sharpLookup.matches).toHaveLength(1);
  expect(sharpLookup.matches[0]?.availability).toBe("missing-port");
});
