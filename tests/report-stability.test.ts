import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { Ajv } from "ajv";
import { expect, it } from "vitest";
import {
  assessReport,
  formatAssessmentReport,
  formatReport,
  scanProject,
} from "@arkcompat/core";
import type { AssessmentReport, ScanReport } from "@arkcompat/contracts";
import { loadKnowledgeStore } from "../packages/knowledge/src/index.js";
import { parseReport } from "../apps/web/src/model.js";

const target = {
  os: "HarmonyOS",
  release: "6.0.0",
  runtime: "arkts",
  apiLevel: 20,
} as const;
const scanSchema = JSON.parse(
  await readFile("packages/contracts/scan-report.schema.json", "utf8"),
) as object;
const assessmentSchema = JSON.parse(
  await readFile("packages/contracts/assessment-report.schema.json", "utf8"),
) as object;
const validateScan = new Ajv({ allErrors: true }).compile(scanSchema);
const validateAssessment = new Ajv({ allErrors: true }).compile(
  assessmentSchema,
);
const asOf = "2026-12-13T23:59:59Z";

function cli(flags: string[]) {
  return execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      "fixtures/developer/source-api",
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
      ...flags,
    ],
    { encoding: "utf8" },
  );
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function fileSha256(path: string) {
  return createHash("sha256")
    .update(await readFile(path))
    .digest("hex");
}

function canonicalFields(report: ScanReport) {
  return {
    schemaVersion: report.schemaVersion,
    scannerVersion: report.scannerVersion,
    target: report.target,
    snapshots: report.snapshots,
    coverage: report.coverage,
    findings: report.findings.map((finding) => ({
      id: finding.id,
      status: finding.status,
      evidence: finding.evidence,
      location: finding.location,
      target: finding.target,
    })),
  };
}

it("keeps report schemas, bytes, projections and CLI/Web semantics stable", async () => {
  const report = await scanProject("fixtures/developer/source-api", target);
  const firstJson = formatReport(report, "json");
  const secondJson = formatReport(
    await scanProject("fixtures/developer/source-api", target),
    "json",
  );
  const markdown = formatReport(report, "markdown");
  const repeatedMarkdown = formatReport(report, "markdown");
  const sarif = formatReport(report, "sarif");
  const repeatedSarif = formatReport(report, "sarif");
  const parsedSarif = JSON.parse(sarif);
  const web = parseReport(cli(["--format", "json"]));

  expect({
    scanSchema: validateScan(JSON.parse(firstJson)),
    jsonStable: firstJson === secondJson,
    markdownStable: markdown === repeatedMarkdown,
    sarifStable: sarif === repeatedSarif,
    cliWeb: canonicalFields(web),
    canonical: canonicalFields(report),
    sarifVersion: parsedSarif.version,
    sarifCoverage: parsedSarif.runs[0].properties.coverage,
    sarifResults: parsedSarif.runs[0].results.map(
      (result: {
        properties: {
          canonicalFindingId: string;
          status: string;
          evidence: unknown;
        };
        locations: { physicalLocation: { region: unknown } }[];
      }) => ({
        id: result.properties.canonicalFindingId,
        status: result.properties.status,
        evidence: result.properties.evidence,
        location: result.locations[0]!.physicalLocation.region,
      }),
    ),
    canonicalResults: report.findings.map((finding) => ({
      id: finding.id,
      status: finding.status,
      evidence: finding.evidence,
      location: {
        startLine: finding.location.line,
        startColumn: finding.location.column,
      },
    })),
  }).toEqual({
    scanSchema: true,
    jsonStable: true,
    markdownStable: true,
    sarifStable: true,
    cliWeb: canonicalFields(report),
    canonical: canonicalFields(report),
    sarifVersion: "2.1.0",
    sarifCoverage: report.coverage,
    sarifResults: report.findings.map((finding) => ({
      id: finding.id,
      status: finding.status,
      evidence: finding.evidence,
      location: {
        startLine: finding.location.line,
        startColumn: finding.location.column,
      },
    })),
    canonicalResults: report.findings.map((finding) => ({
      id: finding.id,
      status: finding.status,
      evidence: finding.evidence,
      location: {
        startLine: finding.location.line,
        startColumn: finding.location.column,
      },
    })),
  });

  const store = await loadKnowledgeStore(
    "fixtures/developer/legacy-data/curated-provenance-snapshot.json",
    asOf,
  );
  const assessment: AssessmentReport = assessReport(report, {
    knowledge: store,
    asOf,
  });
  const assessmentJson = formatAssessmentReport(assessment, "json");
  expect({
    schema: validateAssessment(JSON.parse(assessmentJson)),
    stable: assessmentJson === formatAssessmentReport(assessment, "json"),
    markdownStable:
      formatAssessmentReport(assessment, "markdown") ===
      formatAssessmentReport(assessment, "markdown"),
  }).toEqual({ schema: true, stable: true, markdownStable: true });

  expect({
    json: sha256(firstJson),
    markdown: sha256(markdown),
    sarif: sha256(sarif),
    assessmentJson: sha256(assessmentJson),
    assessmentMarkdown: sha256(formatAssessmentReport(assessment, "markdown")),
  }).toEqual({
    json: "fa735ba2b8aafb9dcaf500314c8fcb4076ce824da59d62f2bbfa0c2587ff8b68",
    markdown:
      "4a292f4031d365d4c1244b1a4b3532eed831de0cb2acd450117a36f0a3eec368",
    sarif: "5a3afecc7fa6e5cff6e7e7889fbb17b97a69dd8daf95a765f53a8eab28fbe080",
    assessmentJson:
      "abdbc4dc53dcb34495f5e6f06da40502ffbd5abecb5abe3f7d8bc11b46aca361",
    assessmentMarkdown:
      "dec1013e360a7d8e9be59e3b72be1e89703739c98fa32efa1f0efc1788152990",
  });

  const evidence = JSON.parse(
    await readFile("docs/evidence/report-stability-2026-12-22.json", "utf8"),
  );
  expect({
    outputHashes: evidence.outputHashes,
    inputHashes: evidence.inputHashes,
  }).toEqual({
    outputHashes: {
      scanJson: sha256(firstJson),
      scanMarkdown: sha256(markdown),
      scanSarif: sha256(sarif),
      assessmentJson: sha256(assessmentJson),
      assessmentMarkdown: sha256(
        formatAssessmentReport(assessment, "markdown"),
      ),
    },
    inputHashes: {
      "fixtures/developer/source-api/package.json": await fileSha256(
        "fixtures/developer/source-api/package.json",
      ),
      "fixtures/developer/source-api/src/imports.ts": await fileSha256(
        "fixtures/developer/source-api/src/imports.ts",
      ),
      "fixtures/developer/source-api/src/loader.cjs": await fileSha256(
        "fixtures/developer/source-api/src/loader.cjs",
      ),
      "fixtures/developer/legacy-data/curated-provenance-snapshot.json":
        await fileSha256(
          "fixtures/developer/legacy-data/curated-provenance-snapshot.json",
        ),
      "packages/contracts/scan-report.schema.json": await fileSha256(
        "packages/contracts/scan-report.schema.json",
      ),
      "packages/contracts/assessment-report.schema.json": await fileSha256(
        "packages/contracts/assessment-report.schema.json",
      ),
    },
  });
});
