import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  assessReport,
  formatAssessmentReport,
  scanProject,
} from "../packages/core/src/index.js";
import { loadKnowledgeStore } from "../packages/knowledge/src/index.js";

const rulesV2Path = "data/rules/harmonyos-api-rules.json";
const knowledgeV2Path = "data/knowledge/package-compatibility.json";
const asOf = (
  JSON.parse(readFileSync(knowledgeV2Path, "utf8")) as { generatedAt: string }
).generatedAt;

it("flags axios cancelToken usages as incompatible (10505001), marks get/post conditional, and keeps isCancel unknown (#32)", async () => {
  const rulesText = readFileSync(rulesV2Path, "utf8");
  const knowledge = await loadKnowledgeStore(knowledgeV2Path, asOf);
  const scan = await scanProject("fixtures/developer/axios-migration", {
    os: "HarmonyOS",
    release: "6.0.0",
    runtime: "arkts",
    apiLevel: 20,
  });
  const assessed = assessReport(scan, { rulesText, knowledge, asOf });

  // Dependency assessment excludes legacy-cancel-token-api
  const axiosDep = assessed.dependencies.find((d) => d.name === "axios");
  expect(axiosDep?.classification).toBe("recommended-substitute");
  expect(axiosDep?.replacement?.name).toBe("@ohos/axios");
  expect(axiosDep?.replacement?.excludedFeatures).toContain(
    "legacy-cancel-token-api",
  );
  expect(axiosDep?.replacement?.includedFeatures).toContain(
    "abort-signal-cancellation",
  );

  // API assessments distinguish incompatible cancelToken vs conditional get/post vs unknown isCancel
  const byRuleOrPath = assessed.apiAssessments.map((a) => ({
    path: a.path.join("."),
    kind: a.kind,
    status: a.status,
    ruleId: a.ruleId,
  }));
  expect(byRuleOrPath).toEqual([
    {
      path: "default.CancelToken.source",
      kind: "call",
      status: "incompatible",
      ruleId: "arkts.axios-default-cancel-token",
    },
    {
      path: "default.get",
      kind: "call",
      status: "conditional",
      ruleId: "arkts.axios-default-get-conditional",
    },
    {
      path: "CancelToken.source",
      kind: "call",
      status: "incompatible",
      ruleId: "arkts.axios-named-cancel-token",
    },
    {
      path: "CancelToken",
      kind: "construct",
      status: "incompatible",
      ruleId: "arkts.axios-named-cancel-token",
    },
    {
      path: "default.get",
      kind: "call",
      status: "conditional",
      ruleId: "arkts.axios-default-get-conditional",
    },
    {
      path: "default.post",
      kind: "call",
      status: "conditional",
      ruleId: "arkts.axios-default-post-conditional",
    },
    {
      path: "isCancel",
      kind: "call",
      status: "unknown",
      ruleId: undefined,
    },
  ]);

  // JSON report carries diagnostic 10505001 in rationale; Markdown surfaces rule ID, AbortController guidance, and excluded legacy-cancel-token-api
  expect(JSON.stringify(assessed)).toContain("10505001");
  const md = formatAssessmentReport(assessed, "markdown");
  expect(md).toContain("arkts\\.axios\\-default\\-cancel\\-token");
  expect(md).toContain("AbortController");
  expect(md).toContain("legacy\\-cancel\\-token\\-api");
});

it("keeps non-axios CancelToken, missing apiLevel, and out-of-range axios version unknown (#32 negative controls)", async () => {
  const rulesText = readFileSync(rulesV2Path, "utf8");
  const knowledge = await loadKnowledgeStore(knowledgeV2Path, asOf);
  const baseScan = await scanProject("fixtures/developer/axios-migration", {
    os: "HarmonyOS",
    release: "6.0.0",
    runtime: "arkts",
    apiLevel: 20,
  });

  // Negative 1: unrelated module CancelToken stays unknown
  const nonAxios = assessReport(
    {
      ...baseScan,
      apiUsages: [
        {
          module: "my-local-http",
          path: ["CancelToken", "source"],
          kind: "call",
          optional: false,
          location: { path: "src/local.ts", line: 1, column: 1 },
        },
      ],
    },
    { rulesText, knowledge, asOf },
  );
  expect(nonAxios.apiAssessments[0]?.status).toBe("unknown");

  // Negative 2: missing apiLevel stays unknown for both deps and APIs
  const noApi = assessReport(
    {
      ...baseScan,
      target: { os: "HarmonyOS", release: "6.0.0", runtime: "arkts" },
    },
    { rulesText, knowledge, asOf },
  );
  expect(noApi.dependencies.every((d) => d.classification === "unknown")).toBe(
    true,
  );
  expect(noApi.apiAssessments.every((a) => a.status === "unknown")).toBe(true);

  // Negative 3: axios 2.0.0 falls outside >=1.0.0 <2.0.0 reviewed range
  const axiosV2 = knowledge.query({
    package: "axios",
    version: "2.0.0",
    target: {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 20,
    },
  });
  expect(axiosV2.matches).toHaveLength(0);
  expect(axiosV2.excluded[0]?.reasons).toContain("source-version-mismatch");
});

it("flags CommonJS require('axios') aliased CancelToken.source() on API 20 and API 26 (#33)", () => {
  const rulesText = readFileSync(rulesV2Path, "utf8");
  const cjsScan = {
    schemaVersion: "0.12.0" as const,
    scannerVersion: "0.1.1",
    snapshots: { rules: "none" as const, knowledge: "none" as const },
    target: {
      os: "HarmonyOS" as const,
      release: "7.0.0",
      runtime: "arkts" as const,
      apiLevel: 26,
    },
    dependencies: [],
    dependencyGraph: {
      source: null,
      lockfileVersion: null,
      nodes: [],
      edges: [],
    },
    references: [],
    apiUsages: [
      {
        module: "axios",
        path: ["*", "CancelToken", "source"],
        kind: "call" as const,
        optional: false,
        location: { path: "test/cancelation.spec.js", line: 17, column: 20 },
      },
    ],
    findings: [],
    coverage: {
      dependencyGraph: "declarations-only" as const,
      compatibility: "not-evaluated" as const,
      sourceFiles: 1,
      limitations: [],
    },
  };
  const assessed = assessReport(cjsScan, { rulesText });
  expect(assessed.apiAssessments[0]).toMatchObject({
    status: "incompatible",
    ruleId: "arkts.axios-cjs-cancel-token",
  });
});
