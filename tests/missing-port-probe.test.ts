import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { predictMissingPorts } from "../packages/evaluation/src/index.js";

const dir = "spikes/harmony-runtime/missing-port";
it("withholds missing-port verdicts after opposite API 20 build results", () => {
  const observations = JSON.parse(
    readFileSync("docs/evidence/missing-port-api20-2026-12-13.json", "utf8"),
  );
  const predictions = predictMissingPorts(
    readFileSync(dir + "/cases.json", "utf8"),
    readFileSync(
      "fixtures/developer/legacy-data/curated-provenance-snapshot.json",
      "utf8",
    ),
    observations.asOf,
  );
  expect(predictions.predictions).toEqual([
    { id: "sharp", actual: "unknown" },
    { id: "zod", actual: "unknown" },
  ]);
  expect(observations.sharp.diagnostic).toContain("utility.mjs:14");
  expect(observations.zod.targetAPIVersion).toBe(60000020);
  for (const name of [
    "Index.ets",
    "check.d.ts.txt",
    "Sharp.js.txt",
    "Zod.js.txt",
    "attribute.js.txt",
    "cases.json",
  ]) {
    const digest = createHash("sha256")
      .update(readFileSync(dir + "/" + name))
      .digest("hex");
    expect(observations.sources[name]).toBe(digest);
  }
});
