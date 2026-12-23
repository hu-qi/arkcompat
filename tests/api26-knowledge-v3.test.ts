import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  assessReport,
  formatAssessmentReport,
} from "../packages/core/src/index.js";
import {
  exportKnowledge,
  importKnowledge,
  loadKnowledgeStore,
} from "../packages/knowledge/src/index.js";

const v3Path = "data/knowledge/package-compatibility.json";
const asOf = (
  JSON.parse(readFileSync(v3Path, "utf8")) as { generatedAt: string }
).generatedAt;
const api26 = {
  os: "HarmonyOS" as const,
  release: "7.0.0",
  runtime: "arkts" as const,
  apiLevel: 26,
};

it("round-trips the expanded API 20 + API 26 v3 knowledge snapshot canonically", () => {
  const text = readFileSync(v3Path, "utf8");
  const snap = importKnowledge(text);
  expect(exportKnowledge(snap)).toBe(text);
  expect(snap.records.length).toBeGreaterThanOrEqual(377);
  expect(snap.records.filter((r) => r.profile.apiLevel === 26)).toHaveLength(
    12,
  );
  expect(
    snap.records.filter(
      (r) => r.profile.apiLevel === 26 && r.review.state === "reviewed",
    ),
  ).toHaveLength(12);
});

it("matches API 26 device-verified packages while rejecting axios 0.34.0 and keeping API levels isolated", async () => {
  const store = await loadKnowledgeStore(v3Path, asOf);
  expect(
    store.query({ package: "fast-deep-equal", version: "3.1.3", target: api26 })
      .matches[0]?.availability,
  ).toBe("pure-js");
  expect(
    store.query({ package: "is-buffer", version: "2.0.5", target: api26 })
      .matches[0]?.availability,
  ).toBe("pure-js");
  expect(
    store.query({ package: "axios", version: "1.7.4", target: api26 })
      .matches[0]?.target?.name,
  ).toBe("@ohos/axios");
  // Legacy axios 0.34.0 (as in uptime-kuma) must not match the 1.x mapping
  const legacy = store.query({
    package: "axios",
    version: "0.34.0",
    target: api26,
  });
  expect(legacy.matches).toHaveLength(0);
  // eventemitter3 failed es2abc (10311011) on device and must not be marked pure-js
  expect(
    store.query({ package: "eventemitter3", version: "5.0.1", target: api26 })
      .matches,
  ).toHaveLength(0);
});

it("separates runtime dependencies from devDependencies in Markdown assessment summary", async () => {
  const knowledge = await loadKnowledgeStore(v3Path, asOf);
  const report = assessReport(
    {
      schemaVersion: "0.12.0",
      scannerVersion: "0.1.1",
      snapshots: { rules: "none", knowledge: "none" },
      target: api26,
      dependencies: [
        {
          name: "fast-deep-equal",
          specifier: "3.1.3",
          section: "dependencies",
          status: "unknown",
        },
        {
          name: "mocha",
          specifier: "10.7.0",
          section: "devDependencies",
          status: "unknown",
        },
      ],
      dependencyGraph: {
        source: null,
        lockfileVersion: null,
        nodes: [],
        edges: [],
      },
      references: [],
      apiUsages: [],
      findings: [],
      coverage: {
        dependencyGraph: "declarations-only",
        compatibility: "not-evaluated",
        sourceFiles: 0,
        limitations: [],
      },
    },
    { knowledge, asOf },
  );
  const md = formatAssessmentReport(report, "markdown");
  expect(md).toContain("## Summary");
  expect(md).toContain(
    "| Runtime (deps/peer/optional) | 1 | 0 | 0 | 1 | 0 | 0 |",
  );
  expect(md).toContain("| Tooling (devDependencies) | 1 | 0 | 0 | 0 | 0 | 1 |");
});
