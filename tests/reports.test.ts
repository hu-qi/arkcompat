import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  formatAssessmentReport,
  formatReport,
  scanProject,
} from "@arkcompat/core";
import type {
  AssessmentReport,
  ScanReport,
  TargetProfile,
} from "@arkcompat/contracts";
const target: TargetProfile = {
  os: "HarmonyOS",
  release: "6.0.0",
  runtime: "arkts",
};
const roots: string[] = [];
async function fixture(
  source = 'import * as fs from "node:fs"; fs.readFile();',
) {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-report-"));
  roots.push(root);
  await writeFile(join(root, "package.json"), "{}");
  await writeFile(join(root, "main.ts"), source);
  return root;
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});
function cli(root: string, flags: string[] = []) {
  return execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      ...flags,
    ],
    { encoding: "utf8" },
  );
}
it("preserves the default JSON representation and CLI bytes", async () => {
  const root = await fixture();
  const report = await scanProject(root, target);
  expect({
    rendered: formatReport(report),
    cli: cli(root),
    explicit: cli(root, ["--format", "json"]),
  }).toEqual({
    rendered: JSON.stringify(report, null, 2),
    cli: JSON.stringify(report, null, 2) + "\n",
    explicit: JSON.stringify(report, null, 2) + "\n",
  });
});
it("keeps Markdown finding IDs, unknown statuses, evidence, targets and limitations", async () => {
  const report = await scanProject(await fixture(), {
    ...target,
    apiLevel: 20,
  });
  const md = formatReport(report, "markdown");
  expect({
    ids: report.findings.every((f) => md.includes(f.id)),
    unknown: md.includes("unknown"),
    target: md.includes("API 20"),
    limitations: report.coverage.limitations.every((l) =>
      md.includes(l.code.replaceAll("-", "\\-")),
    ),
    explanation: md.includes("compatibility has not been evaluated"),
  }).toEqual({
    ids: true,
    unknown: true,
    target: true,
    limitations: true,
    explanation: true,
  });
});
it("escapes Markdown markup, HTML, table delimiters and control characters", async () => {
  const report = await scanProject(await fixture(), target);
  report.findings[0]!.location.path =
    "<script>|[link](https://bad.invalid)\n\u001b.ts";
  report.findings[0]!.explanation = "<img src=x onerror=bad> ` ** \u0000";
  const md = formatReport(report, "markdown");
  expect({
    rawHtml: /<script>|<img/.test(md),
    controls: /[\u0000\u001b]/.test(md),
    escaped: md.includes("&lt;script&gt;\\|\\[link\\]\\("),
    escapedControl: md.includes("u001b"),
  }).toEqual({
    rawHtml: false,
    controls: false,
    escaped: true,
    escapedControl: true,
  });
});
it("maps SARIF informational results to canonical findings and provenance", async () => {
  const report = await scanProject(await fixture(), target);
  const sarif = JSON.parse(formatReport(report, "sarif"));
  const run = sarif.runs[0];
  expect({
    version: sarif.version,
    columnKind: run.columnKind,
    findings: run.results.map(
      (r: {
        ruleId: string;
        level: string;
        kind: string;
        properties: {
          canonicalFindingId: string;
          status: string;
          evidence: unknown;
        };
        locations: unknown;
      }) => [
        r.ruleId,
        r.level,
        r.kind,
        r.properties.canonicalFindingId,
        r.properties.status,
        r.properties.evidence,
      ],
    ),
    coverage: run.properties.coverage,
  }).toEqual({
    version: "2.1.0",
    columnKind: "utf16CodeUnits",
    findings: report.findings.map((f) => [
      f.ruleId,
      "note",
      "informational",
      f.id,
      f.status,
      f.evidence,
    ]),
    coverage: report.coverage,
  });
});
it("encodes SARIF relative filename metacharacters and preserves source regions", async () => {
  const report = await scanProject(await fixture(), target);
  report.findings[0]!.location = { path: "src/a #?%雪.ts", line: 3, column: 8 };
  const sarif = JSON.parse(formatReport(report, "sarif"));
  expect(sarif.runs[0].results[0].locations[0].physicalLocation).toEqual({
    artifactLocation: { uri: "src/a%20%23%3F%25%E9%9B%AA.ts" },
    region: { startLine: 3, startColumn: 8 },
  });
});
it.each([
  "",
  "src/./a.ts",
  "../secret.ts",
  "/absolute.ts",
  "https://bad.invalid/file.ts",
  "C:\\secret.ts",
  "src//a.ts",
])("rejects non-relative SARIF artifact paths: %s", async (path) => {
  const report = await scanProject(await fixture(), target);
  report.findings[0]!.location.path = path;
  expect(() => formatReport(report, "sarif")).toThrow(/relative scan path/);
});
it("keeps empty findings and optional target/limitation fields explicit", async () => {
  const report = await scanProject(await fixture(""), target);
  report.coverage.limitations = [];
  const md = formatReport(report, "markdown"),
    sarif = JSON.parse(formatReport(report, "sarif"));
  expect({
    empty: sarif.runs[0].results,
    rules: sarif.runs[0].tool.driver.rules,
    message: md.includes("No inventory findings"),
    limitation: md.includes("None reported"),
    api: md.includes("API unspecified"),
  }).toEqual({
    empty: [],
    rules: [],
    message: true,
    limitation: true,
    api: true,
  });
});
it.each(["markdown", "sarif"] as const)(
  "keeps deterministic %s CLI/core parity and report immutability",
  async (format) => {
    const root = await fixture("import(privateKey);");
    const report = await scanProject(root, target);
    const before = JSON.stringify(report);
    expect({
      cli: cli(root, ["--format", format]),
      repeated: formatReport(report, format),
      unmodified: JSON.stringify(report),
    }).toEqual({
      cli: formatReport(report, format) + "\n",
      repeated: formatReport(report, format),
      unmodified: before,
    });
  },
);
it.each([
  { flags: ["--format", "html"] },
  { flags: ["--format"] },
  { flags: ["--format", "json", "--format", "sarif"] },
])("rejects invalid output-format flags: $flags", async ({ flags }) => {
  const root = await fixture();
  const r = spawnSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      ...flags,
    ],
    { encoding: "utf8" },
  );
  expect({
    status: r.status,
    stdout: r.stdout,
    usage: r.stderr.includes("Usage:"),
  }).toEqual({ status: 1, stdout: "", usage: true });
});
it("fails fast for an unsupported library formatter argument", async () => {
  const report: ScanReport = await scanProject(await fixture(), target);
  expect(() => formatReport(report, "html" as "json")).toThrow(
    /Unsupported report format/,
  );
});

it("renders prioritized migration plan (P0-P4) and separates local-internal-module calls in EN and zh-CN", () => {
  const baseDep = {
    modulePath: ".",
    section: "dependencies" as const,
    resolvedVersion: "1.0.0",
    excludedRecordReasons: [],
    location: null,
    recommendedAction: "review",
  };
  const assessment: AssessmentReport = {
    schemaVersion: "0.1.0",
    scannerVersion: "0.2.2",
    target: {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 20,
    },
    snapshots: { rules: "none", knowledge: "none" },
    dependencies: [
      {
        ...baseDep,
        name: "sharp",
        specifier: "0.33.0",
        availability: "missing-port",
        classification: "missing-port",
        replacement: null,
      },
      {
        ...baseDep,
        name: "axios",
        specifier: "1.7.9",
        availability: "ohpm-release",
        classification: "recommended-substitute",
        replacement: {
          mappingId: "m1",
          registry: "ohpm",
          name: "@ohos/axios",
          versionRange: "^2.2.15",
          relation: "partial",
          includedFeatures: [],
          excludedFeatures: [],
          reviewer: "r",
          reviewedAt: "2026-12-26T00:00:00Z",
          provenanceUrls: ["https://ohpm.openharmony.cn/"],
        },
      },
      {
        ...baseDep,
        name: "react-native-reanimated",
        specifier: "3.0.0",
        availability: "unknown",
        classification: "unknown",
        replacement: null,
      },
      {
        ...baseDep,
        name: "dayjs",
        specifier: "1.11.13",
        availability: "pure-js",
        classification: "pure-js-usable",
        replacement: null,
      },
      {
        ...baseDep,
        name: "mystery-lib",
        specifier: "1.0.0",
        availability: "unknown",
        classification: "unknown",
        replacement: null,
      },
    ],
    apiAssessments: [
      {
        location: { path: "src/a.ts", line: 1, column: 1 },
        module: "node:fs",
        path: ["readFileSync"],
        kind: "call",
        optional: false,
        status: "incompatible",
        recommendedAction: "replace",
      },
      {
        location: { path: "src/a.ts", line: 2, column: 1 },
        module: "common",
        path: ["helper"],
        kind: "call",
        optional: false,
        status: "unknown",
        reason: "local-internal-module",
        recommendedAction: "local",
      },
      {
        location: { path: "src/a.ts", line: 3, column: 1 },
        module: "mystery-lib",
        path: ["run"],
        kind: "call",
        optional: false,
        status: "unknown",
        reason: "no-exact-rule",
        recommendedAction: "verify",
      },
    ],
    summary: {
      dependencies: {
        total: 5,
        ohpmRelease: 1,
        gitcodePort: 0,
        pureJs: 1,
        missingPort: 1,
        unknown: 2,
        recommendedSubstitutes: 1,
      },
      apis: {
        total: 3,
        incompatible: 1,
        conditional: 0,
        potentialRisk: 0,
        unknown: 2,
      },
    },
    limitations: [],
  };
  const en = formatAssessmentReport(assessment, "markdown", "en");
  expect(en).toContain("## Prioritized migration plan");
  expect(en).toContain("P0 · Blockers");
  expect(en).toContain("sharp");
  expect(en).toContain("node:fs (1)");
  expect(en).toContain("P1 · Verified OHPM substitutes (1)");
  expect(en).toContain("axios → @ohos/axios");
  expect(en).toContain("unreviewed heuristic, not verified");
  expect(en).toContain("react\\-native\\-reanimated");
  expect(en).toContain("1 external unknown, 1 local-internal-module");

  const zh = formatAssessmentReport(assessment, "markdown", "zh-CN");
  expect(zh).toContain("## 迁移行动清单（按优先级排序）");
  expect(zh).toContain("未人工复核启发式，非已验证结论");
  expect(zh).toContain(
    "外部 unknown 未知 1，工程内部模块 local-internal-module 1",
  );
});

it("renders advisoryTriage chains, manifest signals, and dev-tooling separation in EN and zh-CN", () => {
  const assessment: AssessmentReport = {
    schemaVersion: "0.1.0",
    scannerVersion: "0.2.2",
    target: {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 20,
    },
    snapshots: { rules: "none", knowledge: "none" },
    dependencies: [
      {
        modulePath: ".",
        name: "img-wrapper",
        section: "dependencies",
        specifier: "^1.0.0",
        resolvedVersion: "1.0.0",
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: [],
        location: null,
        recommendedAction: "review",
      },
      {
        modulePath: ".",
        name: "local-gyp-pkg",
        section: "dependencies",
        specifier: "^1.0.0",
        resolvedVersion: "1.0.0",
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: [],
        location: null,
        recommendedAction: "review",
      },
      {
        modulePath: ".",
        name: "eslint-helper",
        section: "dependencies",
        specifier: "^1.0.0",
        resolvedVersion: "1.0.0",
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: [],
        location: null,
        recommendedAction: "review",
      },
    ],
    apiAssessments: [],
    summary: {
      dependencies: {
        total: 3,
        ohpmRelease: 0,
        gitcodePort: 0,
        pureJs: 0,
        missingPort: 0,
        unknown: 3,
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
      disclaimer: "Unreviewed heuristic",
      dependencies: [
        {
          modulePath: ".",
          name: "img-wrapper",
          section: "dependencies",
          tier: "graph-taint",
          category: "native-addon",
          confidence: "high",
          via: ["img-wrapper", "sharp"],
          evidence: "reaches sharp",
          recommendedAction: "replace",
        },
        {
          modulePath: ".",
          name: "local-gyp-pkg",
          section: "dependencies",
          tier: "manifest-static",
          category: "native-addon",
          confidence: "high",
          evidence: "gypfile",
          recommendedAction: "replace",
        },
        {
          modulePath: ".",
          name: "eslint-helper",
          section: "dependencies",
          tier: "namespace-pattern",
          category: "dev-tooling",
          confidence: "high",
          evidence: "tooling",
          recommendedAction: "exclude",
        },
      ],
      apiModules: [],
      summary: {
        totalUnknownRuntimeDeps: 3,
        triagedRuntimeDeps: 3,
        unclassifiedRuntimeDeps: 0,
        totalUnknownExternalApiCalls: 5,
        triagedExternalApiCalls: 4,
        unclassifiedExternalApiCalls: 1,
        byTier: [{ key: "graph-taint", count: 4 }],
        byCategory: [{ key: "native-addon", count: 4 }],
      },
    },
  };
  const en = formatAssessmentReport(assessment, "markdown", "en");
  expect(en).toContain("Dev/build tooling in runtime deps");
  expect(en).toContain("Advisory structural triage");
  expect(en).toContain("img\\-wrapper → sharp");
  expect(en).toContain("local\\-gyp\\-pkg");
  expect(en).toContain("triaged 3/3");

  const zh = formatAssessmentReport(assessment, "markdown", "zh-CN");
  expect(zh).toContain("结构化分流（未人工复核启发式");
  expect(zh).toContain("传递依赖污染链示例");
  expect(zh).toContain("本地清单静态信号示例");
});

it("formats AssessmentReport as SARIF 2.1.0 with severity levels and omits unknown items", () => {
  const assessment: AssessmentReport = {
    schemaVersion: "0.1.0",
    scannerVersion: "0.2.2",
    target: {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 20,
    },
    snapshots: { rules: "none", knowledge: "none" },
    dependencies: [],
    apiAssessments: [
      {
        location: { path: "src/a.ts", line: 2, column: 3 },
        module: "node:fs",
        path: ["readFileSync"],
        kind: "call",
        optional: false,
        status: "incompatible",
        ruleId: "r.fs",
        rationale: "No node:fs in ArkTS",
        recommendedAction: "Use CoreFileKit",
      },
      {
        location: { path: "src/a.ts", line: 4, column: 1 },
        module: "window",
        path: ["open"],
        kind: "call",
        optional: false,
        status: "conditional",
        recommendedAction: "Use ArkWeb",
      },
      {
        location: { path: "src/a.ts", line: 5, column: 1 },
        module: "node:fs",
        path: ["statSync"],
        kind: "call",
        optional: false,
        status: "incompatible",
        ruleId: "r.fs",
        rationale: "No node:fs in ArkTS",
        recommendedAction: "Use CoreFileKit",
      },
      {
        location: { path: "src/a.ts", line: 5, column: 9 },
        module: "risk-mod",
        path: ["run"],
        kind: "call",
        optional: false,
        status: "potential-risk",
        recommendedAction: "Test on device",
      },
      {
        location: { path: "src/a.ts", line: 6, column: 1 },
        module: "unknown-lib",
        path: ["foo"],
        kind: "call",
        optional: false,
        status: "unknown",
        recommendedAction: "Verify",
      },
    ],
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
        total: 5,
        incompatible: 2,
        conditional: 1,
        potentialRisk: 1,
        unknown: 1,
      },
    },
    limitations: [],
    advisoryTriage: {
      disclaimer: "Unreviewed",
      dependencies: [],
      apiModules: [],
      summary: {
        totalUnknownRuntimeDeps: 0,
        triagedRuntimeDeps: 0,
        unclassifiedRuntimeDeps: 0,
        totalUnknownExternalApiCalls: 1,
        triagedExternalApiCalls: 0,
        unclassifiedExternalApiCalls: 1,
        byTier: [],
        byCategory: [],
      },
    },
  };
  const sarif = JSON.parse(formatAssessmentReport(assessment, "sarif"));
  expect(sarif.version).toBe("2.1.0");
  expect(sarif.runs[0].results.length).toBe(4);
  expect(sarif.runs[0].properties.advisoryTriageSummary).toBeDefined();
  expect(sarif.runs[0].results[0]).toMatchObject({
    ruleId: "r.fs",
    level: "error",
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: "src/a.ts" },
          region: { startLine: 2, startColumn: 3 },
        },
      },
    ],
  });
  expect(sarif.runs[0].results[1].level).toBe("warning");
  expect(sarif.runs[0].results[3].level).toBe("note");
});

it("surfaces excludedFeatures caveats inline for P1 substitutes and P3 pure-JS items in EN and zh-CN plans", () => {
  const baseDep = {
    modulePath: ".",
    section: "dependencies" as const,
    resolvedVersion: "1.0.0",
    excludedRecordReasons: [],
    location: null,
  };
  const assessment: AssessmentReport = {
    schemaVersion: "0.1.0",
    scannerVersion: "0.2.2",
    target: {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 20,
    },
    snapshots: { rules: "none", knowledge: "none" },
    dependencies: [
      {
        ...baseDep,
        name: "fuse.js",
        specifier: "6.6.2",
        availability: "ohpm-release",
        classification: "recommended-substitute",
        replacement: {
          mappingId: "m.fuse",
          registry: "ohpm",
          name: "@isrc/fuse.js",
          versionRange: "^1.0.1",
          relation: "partial",
          includedFeatures: ["ohpm-port-exists"],
          excludedFeatures: [
            "upstream-v6-not-v7",
            "mutates-globalthis-process",
          ],
          reviewer: "r",
          reviewedAt: "2026-12-27T00:00:00Z",
          provenanceUrls: ["https://ohpm.openharmony.cn/"],
        },
        recommendedAction: "Replace",
      },
      {
        ...baseDep,
        name: "redux",
        specifier: "5.0.1",
        availability: "pure-js",
        classification: "pure-js-usable",
        replacement: null,
        recommendedAction:
          "Reviewed as pure-JS usable (partial) on arkts; verify excluded features (default-entry-reads-process-env, api20-runtime-unverified) against application usage.",
      },
    ],
    apiAssessments: [],
    summary: {
      dependencies: {
        total: 2,
        ohpmRelease: 1,
        gitcodePort: 0,
        pureJs: 1,
        missingPort: 0,
        unknown: 0,
        recommendedSubstitutes: 1,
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
  };
  const en = formatAssessmentReport(assessment, "markdown", "en");
  expect(en).toContain("[caveats: upstream\\-v6\\-not\\-v7");
  expect(en).toContain("mutates\\-globalthis\\-process");
  expect(en).toContain("[caveats: default\\-entry\\-reads\\-process\\-env");
  const zh = formatAssessmentReport(assessment, "markdown", "zh-CN");
  expect(zh).toContain("[注意: upstream\\-v6\\-not\\-v7");
  expect(zh).toContain("[注意: default\\-entry\\-reads\\-process\\-env");
});
