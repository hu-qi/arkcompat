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
    json: "cae46fc36f65c59e92272e1ba3ed078f8811850464dc8dde66d5a8c05858e365",
    markdown:
      "fe5554e5e2ca69749c121113ef6f90ff3acd5269c7c573ee5fe3b86188c55ccb",
    sarif: "da6e66fd21c919e867da7f3e6e06e3ff55f352424de0ab014e03814604d6a204",
    assessmentJson:
      "79d6a241749163034d745d10fd9b4f7656d78b0d2a31755e09cbcf59b158c62c",
    assessmentMarkdown:
      "c03d5b81ab177ec2947238a25c1d6d06ae53d88f97eecfb72016d9c24bf2d94f",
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
