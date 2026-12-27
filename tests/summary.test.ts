import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  assessReport,
  buildAssessmentSummary,
  buildScanSummary,
  formatReportSummary,
  scanProject,
  summarizeReportJson,
} from "@arkcompat/core";
import type { AssessmentReport, TargetProfile } from "@arkcompat/contracts";
import { loadKnowledgeStore } from "../packages/knowledge/src/index.js";

const target: TargetProfile = {
  os: "HarmonyOS",
  release: "6.0.0",
  runtime: "arkts",
  apiLevel: 20,
};
const roots: string[] = [];

async function makeFixture(
  pkg: object = { dependencies: { axios: "^1.0.0" } },
  source = 'import * as fs from "node:fs"; fs.readFileSync("a");',
) {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-summary-"));
  roots.push(root);
  await writeFile(join(root, "package.json"), JSON.stringify(pkg, null, 2));
  await writeFile(join(root, "main.ts"), source);
  return root;
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});

it("summarizes scan reports with resolution breakdown, findings, top modules and next steps", async () => {
  const root = await makeFixture();
  const report = await scanProject(root, target);
  report.dependencyGraph.edges = [
    {
      from: "",
      name: "a",
      specifier: "^1.0.0",
      section: "dependencies",
      to: "a@1.0.0",
      resolution: "locked",
    },
    {
      from: "",
      name: "b",
      specifier: "^2.0.0",
      section: "dependencies",
      to: "b@1.0.0",
      resolution: "mismatch",
    },
    {
      from: "",
      name: "c",
      specifier: "^1.0.0",
      section: "dependencies",
      to: null,
      resolution: "missing",
    },
    {
      from: "",
      name: "d",
      specifier: "git+https://example.invalid/d.git",
      section: "devDependencies",
      to: null,
      resolution: "unsupported",
    },
  ];
  const summary = buildScanSummary(report);
  expect(summary.kind).toBe("scan");
  expect(summary.dependencies.edgesByResolution).toEqual({
    locked: 1,
    mismatch: 1,
    missing: 1,
    unsupported: 1,
  });
  expect(summary.source.topApiModules).toEqual([{ key: "node:fs", count: 1 }]);
  expect(summary.findings.unknownReason).toContain("inventory-only");
  expect(
    summary.nextSteps.some((step) => step.includes("semver mismatch")),
  ).toBe(true);
  expect(summary.nextSteps.some((step) => step.includes("missing"))).toBe(true);

  const md = formatReportSummary(summary, "markdown");
  expect(md).toContain("# ArkCompat Scan Summary");
  expect(md).toContain("Inventory only");
  expect(md).toContain("arkcompat assess <project> --runtime arkts");
});

it("handles empty projects and missing API level cleanly", async () => {
  const root = await makeFixture({}, "");
  const report = await scanProject(root, {
    os: "HarmonyOS",
    release: "6.0.0",
    runtime: "arkts",
  });
  report.coverage.limitations = [];
  const summary = buildScanSummary(report);
  expect(summary.dependencies.declaredTotal).toBe(0);
  expect(summary.findings.total).toBe(0);
  expect(summary.nextSteps.some((s) => s.includes("--api-level"))).toBe(true);

  const md = formatReportSummary(summary, "markdown");
  expect(md).toContain("No inventory findings recorded.");
  expect(md).toContain("No imported API usages recorded.");
  expect(md).toContain("None reported.");
});

it("distinguishes unreviewed candidate hits from reviewed substitutes in assessment summary", async () => {
  const root = await makeFixture({
    dependencies: { axios: "1.21.1" },
  });
  const scan = await scanProject(root, target);
  const store = await loadKnowledgeStore(
    "fixtures/developer/legacy-data/curated-provenance-snapshot.json",
    "2026-12-13T23:59:59Z",
  );
  const assessment = assessReport(scan, {
    knowledge: store,
    asOf: "2026-12-13T23:59:59Z",
  });
  const summary = buildAssessmentSummary(assessment);
  expect(summary.kind).toBe("assessment");
  expect(summary.dependencies.recommendedSubstitutes).toBe(0);
  expect(summary.dependencies.candidateHits).toBe(1);
  expect(summary.apis.unknownByReason).toEqual([
    { key: "no-rules-snapshot", count: 1 },
  ]);
  expect(summary.nextSteps.some((s) => s.includes("--rules"))).toBe(true);
  expect(
    summary.nextSteps.some((s) => s.includes("unreviewed candidate record")),
  ).toBe(true);

  const md = formatReportSummary(summary, "markdown");
  expect(md).toContain("# ArkCompat Assessment Summary");
  expect(md).toContain("not\\-reviewed");
  expect(md).toContain("no\\-rules\\-snapshot");
});

it("renders reviewed substitutes and risk API modules cleanly", () => {
  const assessment: AssessmentReport = {
    schemaVersion: "0.1.0",
    scannerVersion: "0.1.1",
    target,
    snapshots: {
      rules: { id: "rules-v1", sha256: "a".repeat(64) },
      knowledge: {
        id: "kb-v1",
        sha256: "b".repeat(64),
        asOf: "2026-12-13T00:00:00Z",
      },
    },
    dependencies: [
      {
        modulePath: ".",
        name: "demo-pkg",
        section: "dependencies",
        specifier: "^1.0.0",
        resolvedVersion: "1.0.0",
        availability: "ohpm-release",
        classification: "recommended-substitute",
        replacement: {
          mappingId: "demo.map",
          registry: "ohpm",
          name: "@ohos/demo",
          versionRange: "^2.0.0",
          relation: "partial",
          includedFeatures: ["a"],
          excludedFeatures: ["b"],
          reviewer: "reviewer-1",
          reviewedAt: "2026-12-13T00:00:00Z",
          provenanceUrls: ["https://example.invalid"],
        },
        excludedRecordReasons: [],
        location: null,
        recommendedAction: "Evaluate @ohos/demo",
      },
    ],
    apiAssessments: [
      {
        location: { path: "main.ts", line: 1, column: 1 },
        module: "node:fs",
        path: ["readFileSync"],
        kind: "call",
        optional: false,
        status: "incompatible",
        ruleId: "arkts.node-fs-builtin",
        severity: "critical",
        rationale: "Unavailable",
        recommendedAction: "Use CoreFileKit",
      },
    ],
    summary: {
      dependencies: {
        total: 1,
        ohpmRelease: 1,
        gitcodePort: 0,
        pureJs: 0,
        missingPort: 0,
        unknown: 0,
        recommendedSubstitutes: 1,
      },
      apis: {
        total: 1,
        incompatible: 1,
        conditional: 0,
        potentialRisk: 0,
        unknown: 0,
      },
    },
    limitations: [],
  };
  const md = formatReportSummary(
    buildAssessmentSummary(assessment),
    "markdown",
  );
  expect(md).toContain("Reviewed Substitutes");
  expect(md).toContain("@ohos/demo");
  expect(md).toContain("Top Risk API Modules");
  expect(md).toContain("node:fs");
});

it("escapes HTML, markdown syntax and control characters in summary markdown", async () => {
  const root = await makeFixture();
  const report = await scanProject(root, target);
  report.target.release = "6.0.0`rm -rf`\u001b";
  delete report.target.apiLevel;
  report.apiUsages[0]!.module = "<script>alert(1)</script>|\u0000";
  const md = formatReportSummary(buildScanSummary(report), "markdown");
  expect(md).not.toMatch(/<script>/);
  expect(md).not.toMatch(/[\u0000\u001b]/);
  expect(md).toContain("&lt;script&gt;");
  // Invalid release falls back cleanly in fenced code block
  expect(md).toContain(
    "arkcompat assess <project> --runtime arkts --release 6.0.0",
  );
});

it.each([
  ["not json", /Invalid report JSON/],
  ["[]", /Unsupported report format/],
  ['{"schemaVersion":"9.9.9"}', /Unsupported report format/],
  ['{"schemaVersion":"0.12.0"}', /Unsupported report format/],
])("rejects invalid report JSON input: %s", (input, pattern) => {
  expect(() => summarizeReportJson(input)).toThrow(pattern);
});

it("supports CLI scan/assess --format summary and offline summarize command", async () => {
  const root = await makeFixture({ dependencies: { axios: "1.21.1" } });
  const rawScan = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
    ],
    { encoding: "utf8" },
  );
  const reportPath = join(root, "report.json");
  await writeFile(reportPath, rawScan);

  const scanSummaryCli = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
      "--format",
      "summary",
    ],
    { encoding: "utf8" },
  );
  const summarizeMdCli = execFileSync(
    process.execPath,
    ["apps/cli/dist/index.js", "summarize", reportPath],
    { encoding: "utf8" },
  );
  expect(summarizeMdCli).toBe(scanSummaryCli);

  const summarizeJsonCli = execFileSync(
    process.execPath,
    ["apps/cli/dist/index.js", "summarize", reportPath, "--format", "json"],
    { encoding: "utf8" },
  );
  expect(JSON.parse(summarizeJsonCli).kind).toBe("scan");

  const assessSummaryCli = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "assess",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
      "--rules",
      "fixtures/developer/legacy-data/harmonyos-6.0-api20-rules.json",
      "--knowledge",
      "fixtures/developer/legacy-data/curated-provenance-snapshot.json",
      "--as-of",
      "2026-12-13T23:59:59Z",
      "--format",
      "summary",
    ],
    { encoding: "utf8" },
  );
  expect(assessSummaryCli).toContain("# ArkCompat Assessment Summary");
  expect(assessSummaryCli).toContain("incompatible | 1");

  const badFormat = spawnSync(
    process.execPath,
    ["apps/cli/dist/index.js", "summarize", reportPath, "--format", "html"],
    { encoding: "utf8" },
  );
  expect(badFormat.status).toBe(1);
  expect(badFormat.stdout).toBe("");

  const linkPath = join(root, "link.json");
  await symlink(reportPath, linkPath);
  const badLink = spawnSync(
    process.execPath,
    ["apps/cli/dist/index.js", "summarize", linkPath],
    { encoding: "utf8" },
  );
  expect(badLink.status).toBe(1);
  expect(badLink.stderr).toContain("report JSON");

  const badArgCount = spawnSync(
    process.execPath,
    ["apps/cli/dist/index.js", "summarize", reportPath, "--extra"],
    { encoding: "utf8" },
  );
  expect(badArgCount.status).toBe(1);
});

it("covers assessment summary fallbacks, sorting, limitations and unsupported formats", async () => {
  const root = await makeFixture({ dependencies: {} }, "");
  const scan = await scanProject(root, {
    os: "HarmonyOS",
    release: "6.0.0",
    runtime: "arkts",
  });
  scan.apiUsages = [
    {
      module: "z-mod",
      path: ["a"],
      kind: "call",
      optional: false,
      location: { path: "main.ts", line: 1, column: 1 },
    },
    {
      module: "a-mod",
      path: ["b"],
      kind: "call",
      optional: false,
      location: { path: "main.ts", line: 2, column: 1 },
    },
  ];
  delete scan.modules;
  scan.target.runtime = "invalid" as TargetProfile["runtime"];
  const scanSummary = buildScanSummary(scan);
  expect(scanSummary.modules.total).toBe(0);
  expect(scanSummary.source.topApiModules.map((e) => e.key)).toEqual([
    "a-mod",
    "z-mod",
  ]);
  expect(formatReportSummary(scanSummary, "markdown")).toContain(
    "--runtime arkts",
  );
  expect(() => formatReportSummary(scanSummary, "html" as "markdown")).toThrow(
    /Unsupported summary format/,
  );
  expect(formatReportSummary(scanSummary, "json")).toContain('"kind": "scan"');

  const noSnapshotAssessment: AssessmentReport = {
    schemaVersion: "0.1.0",
    scannerVersion: "0.1.1",
    target: { os: "HarmonyOS", release: "6.0.0", runtime: "arkts" },
    snapshots: { rules: "none", knowledge: "none" },
    dependencies: [],
    apiAssessments: [],
    summary: {
      dependencies: {
        total: 0,
        ohpmRelease: 0,
        gitcodePort: 0,
        pureJs: 0,
        missingPort: 0,
        unknown: 0,
        recommendedSubstitutes: 0,
      },
      apis: {
        total: 0,
        incompatible: 0,
        conditional: 0,
        potentialRisk: 0,
        unknown: 0,
      },
    },
    limitations: [{ code: "demo-limit", path: "main.ts" }],
  };
  const noSnapSummary = summarizeReportJson(
    JSON.stringify(noSnapshotAssessment),
  );
  expect(noSnapSummary.kind).toBe("assessment");
  expect(noSnapSummary.nextSteps.some((s) => s.includes("--rules"))).toBe(true);
  expect(noSnapSummary.nextSteps.some((s) => s.includes("--knowledge"))).toBe(
    true,
  );
  expect(noSnapSummary.nextSteps.some((s) => s.includes("--api-level"))).toBe(
    true,
  );
  const noSnapMd = formatReportSummary(noSnapSummary, "markdown");
  expect(noSnapMd).toContain("demo\\-limit");

  const completeAssessment: AssessmentReport = {
    ...noSnapshotAssessment,
    target,
    snapshots: {
      rules: { id: "r", sha256: "a".repeat(64) },
      knowledge: {
        id: "k",
        sha256: "b".repeat(64),
        asOf: "2026-12-19T00:00:00Z",
      },
    },
    dependencies: [
      {
        modulePath: ".",
        name: "pkg-b",
        section: "dependencies",
        specifier: "1.0.0",
        resolvedVersion: "1.0.0",
        availability: "ohpm-release",
        classification: "recommended-substitute",
        replacement: {
          mappingId: "m1",
          registry: "ohpm",
          name: "@ohos/b",
          versionRange: "^1.0.0",
          relation: "full",
          includedFeatures: [],
          excludedFeatures: [],
          reviewer: "r1",
          reviewedAt: "2026-12-19T00:00:00Z",
          provenanceUrls: [],
        },
        excludedRecordReasons: [],
        location: null,
        recommendedAction: "ok",
      },
      {
        modulePath: ".",
        name: "pkg-a",
        section: "dependencies",
        specifier: "1.0.0",
        resolvedVersion: "1.0.0",
        availability: "ohpm-release",
        classification: "recommended-substitute",
        replacement: {
          mappingId: "m2",
          registry: "ohpm",
          name: "@ohos/a2",
          versionRange: "^1.0.0",
          relation: "full",
          includedFeatures: [],
          excludedFeatures: [],
          reviewer: "r1",
          reviewedAt: "2026-12-19T00:00:00Z",
          provenanceUrls: [],
        },
        excludedRecordReasons: [],
        location: null,
        recommendedAction: "ok",
      },
      {
        modulePath: ".",
        name: "pkg-a",
        section: "dependencies",
        specifier: "1.0.0",
        resolvedVersion: "1.0.0",
        availability: "ohpm-release",
        classification: "recommended-substitute",
        replacement: {
          mappingId: "m3",
          registry: "ohpm",
          name: "@ohos/a1",
          versionRange: "^1.0.0",
          relation: "full",
          includedFeatures: [],
          excludedFeatures: [],
          reviewer: "r1",
          reviewedAt: "2026-12-19T00:00:00Z",
          provenanceUrls: [],
        },
        excludedRecordReasons: [],
        location: null,
        recommendedAction: "ok",
      },
    ],
    apiAssessments: [
      {
        location: { path: "main.ts", line: 1, column: 1 },
        module: "mystery",
        path: ["fn"],
        kind: "call",
        optional: false,
        status: "unknown",
        recommendedAction: "check",
      },
    ],
    summary: {
      dependencies: {
        total: 3,
        ohpmRelease: 3,
        gitcodePort: 0,
        pureJs: 0,
        missingPort: 0,
        unknown: 0,
        recommendedSubstitutes: 3,
      },
      apis: {
        total: 1,
        incompatible: 0,
        conditional: 0,
        potentialRisk: 0,
        unknown: 1,
      },
    },
    limitations: [],
  };
  const completeSummary = buildAssessmentSummary(completeAssessment);
  expect(
    completeSummary.dependencies.topSubstitutes.map((s) => s.substitute),
  ).toEqual([
    "ohpm:@ohos/a1 (^1.0.0)",
    "ohpm:@ohos/a2 (^1.0.0)",
    "ohpm:@ohos/b (^1.0.0)",
  ]);
  expect(completeSummary.apis.unknownByReason).toEqual([
    { key: "unspecified", count: 1 },
  ]);
  expect(completeSummary.nextSteps[0]).toContain("Static assessment complete");
  expect(() => summarizeReportJson('{"schemaVersion":"0.1.0"}')).toThrow(
    /Unsupported report format/,
  );
  expect(summarizeReportJson(JSON.stringify(scan)).kind).toBe("scan");
});

it("includes optional advisoryTriage summary in EN and zh-CN markdown", () => {
  const assessment: AssessmentReport = {
    schemaVersion: "0.1.0",
    scannerVersion: "0.2.2",
    target,
    snapshots: { rules: "none", knowledge: "none" },
    dependencies: [],
    apiAssessments: [],
    summary: {
      dependencies: {
        total: 0,
        ohpmRelease: 0,
        gitcodePort: 0,
        pureJs: 0,
        missingPort: 0,
        unknown: 0,
        recommendedSubstitutes: 0,
      },
      apis: {
        total: 0,
        incompatible: 0,
        conditional: 0,
        potentialRisk: 0,
        unknown: 0,
      },
    },
    limitations: [],
    advisoryTriage: {
      disclaimer: "Unreviewed",
      dependencies: [],
      apiModules: [],
      summary: {
        totalUnknownRuntimeDeps: 10,
        triagedRuntimeDeps: 8,
        unclassifiedRuntimeDeps: 2,
        totalUnknownExternalApiCalls: 20,
        triagedExternalApiCalls: 17,
        unclassifiedExternalApiCalls: 3,
        byTier: [{ key: "namespace-pattern", count: 17 }],
        byCategory: [{ key: "node-server", count: 17 }],
      },
    },
  };
  const summary = buildAssessmentSummary(assessment);
  expect(summary.advisoryTriage).toEqual(assessment.advisoryTriage!.summary);
  expect(summary.nextSteps.some((s) => s.includes("Advisory triage"))).toBe(
    true,
  );
  const en = formatReportSummary(summary, "markdown", "en");
  expect(en).toContain("Advisory Triage (Unreviewed Structural Heuristics)");
  expect(en).toContain("namespace\\-pattern");
  const zh = formatReportSummary(summary, "markdown", "zh-CN");
  expect(zh).toContain("结构化启发式分流（未人工复核，非已验证结论）");
  expect(zh).toContain("node\\-server");
  expect(zh).toContain("## API 调用评估");
  expect(zh).toContain("## 评估限制");
  expect(zh).toContain("## 建议后续步骤");
});
