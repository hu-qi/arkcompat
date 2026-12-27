#!/usr/bin/env node
import { existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  apiRuleSnapshotByteLimit,
  assessReport,
  buildAssessmentSummary,
  buildScanSummary,
  catalogInputByteLimit,
  collectTsconfigAliasPatterns,
  evaluateApiRules,
  explainFinding,
  formatAssessmentReport,
  formatCatalogLookup,
  formatOhpmRegistryLookup,
  formatReport,
  formatReportSummary,
  formatUnknownOhpmGapMarkdown,
  isValidOhpmQuery,
  isValidPackageName,
  lookupCatalogPackage,
  lookupCatalogScan,
  lookupOhpmRegistryPackage,
  lookupOhpmRegistryScan,
  matchUnknownDependenciesInOhpmRegistry,
  ohpmRegistryInputByteLimit,
  parseCatalogIndex,
  parseOhpmRegistryIndex,
  reportInputByteLimit,
  scanProject,
  summarizeReportJson,
} from "@arkcompat/core";
import type {
  CatalogLookupResult,
  OhpmRegistryLookupResult,
  AssessmentReportFormat,
  ReportFormat,
  ReportLanguage,
  SummaryOutputFormat,
} from "@arkcompat/core";
import { ARKCOMPAT_VERSION } from "@arkcompat/contracts";
import type { TargetProfile } from "@arkcompat/contracts";

import { readLocalUtf8 } from "./local-input.js";

function renderCatalogOutput(
  format: "markdown" | "json",
  catRes: CatalogLookupResult | null,
  regRes: OhpmRegistryLookupResult | null,
): string {
  if (catRes && regRes) {
    return format === "json"
      ? JSON.stringify(
          {
            kind: "combined-catalog-lookup",
            catalogLookup: catRes,
            ohpmRegistryLookup: regRes,
          },
          null,
          2,
        )
      : `${formatCatalogLookup(catRes, "markdown")}\n\n---\n\n${formatOhpmRegistryLookup(regRes, "markdown")}`;
  }
  if (catRes) return formatCatalogLookup(catRes, format);
  return formatOhpmRegistryLookup(regRes!, format);
}

function resolveBundledDataPath(relPath: string): string | undefined {
  for (const prefix of ["../data/", "../../data/", "../../../data/"]) {
    const candidate = fileURLToPath(
      new URL(`${prefix}${relPath}`, import.meta.url),
    );
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

function parseLang(raw?: string): ReportLanguage {
  if (!raw) return "en";
  const norm = raw.trim().toLowerCase();
  if (norm === "zh" || norm === "zh-cn") return "zh-CN";
  if (norm === "en" || norm === "en-us") return "en";
  throw new Error(fullUsage);
}

const usage =
  "Usage: arkcompat scan <project> --runtime <arkts|arkweb|react-native> --release <x.y.z> [--api-level <integer>] [--timeout-ms <milliseconds>] [--exclude <dir-or-path>] [--assess] [--format <json|markdown|sarif|summary>] [--lang <en|zh-CN>]\n       arkcompat api-rules <project> --runtime <arkts|arkweb|react-native> --release <x.y.z> [--api-level <integer>] [--exclude <dir-or-path>] --rules <snapshot.json>\n       arkcompat explain <project> --finding-id <sha256> --runtime <arkts|arkweb|react-native> --release <x.y.z> [--api-level <integer>]\n       arkcompat summarize <report.json> [--format <markdown|json>] [--lang <en|zh-CN>]\n       arkcompat catalog <project-or-package> [--catalog <index.json>] [--ohpm-registry <ohpm-registry-index.json>] [--transitive] [--format <markdown|json>]\n       arkcompat knowledge-export <snapshot.json>\n       arkcompat ohpm-evidence <capture.json> <package> <version> <observed-at-utc>";
const assessUsage =
  "       arkcompat assess <project> --runtime <arkts|arkweb|react-native> --release <x.y.z> [--api-level <integer>] [--exclude <dir-or-path>] [--rules <snapshot.json>] [--knowledge <snapshot.json> --as-of <utc> [--cumulative-api-level]] [--ohpm-registry <ohpm-registry-index.json>] [--format <json|markdown|summary>] [--lang <en|zh-CN>]\n       arkcompat --version";
const fullUsage = `${usage}\n${assessUsage}`;
async function main(args: string[]) {
  if (args.length === 1 && (args[0] === "--help" || args[0] === "-h")) {
    console.log(fullUsage);
    return;
  }
  if (
    args.length === 1 &&
    (args[0] === "--version" || args[0] === "-v" || args[0] === "version")
  ) {
    console.log(`arkcompat ${ARKCOMPAT_VERSION}`);
    return;
  }
  if (args[0] === "ohpm-evidence") {
    const [, path, name, version, observedAt] = args;
    if (
      args.length !== 5 ||
      !path ||
      path.startsWith("--") ||
      !name ||
      !version ||
      !observedAt
    )
      throw new Error(fullUsage);
    const { inspectOhpmCapture, ohpmCaptureByteLimit } =
      await import("@arkcompat/knowledge");
    const text = await readLocalUtf8(
      path,
      ohpmCaptureByteLimit,
      "OHPM metadata capture",
    );
    console.log(
      JSON.stringify(
        inspectOhpmCapture(text, name, version, observedAt),
        null,
        2,
      ),
    );
    return;
  }
  if (args[0] === "summarize") {
    const [, path, ...rest] = args;
    if (!path || path.startsWith("--")) throw new Error(fullUsage);
    let format: SummaryOutputFormat = "markdown";
    let lang: ReportLanguage = "en";
    for (let i = 0; i < rest.length; i += 2) {
      const flag = rest[i];
      const val = rest[i + 1];
      if (!val) throw new Error(fullUsage);
      if (flag === "--format") {
        if (val !== "markdown" && val !== "json") throw new Error(fullUsage);
        format = val;
      } else if (flag === "--lang") {
        lang = parseLang(val);
      } else {
        throw new Error(fullUsage);
      }
    }
    const text = await readLocalUtf8(path, reportInputByteLimit, "report JSON");
    console.log(formatReportSummary(summarizeReportJson(text), format, lang));
    return;
  }
  if (args[0] === "catalog") {
    const [, subject, ...rest] = args;
    if (!subject || subject.startsWith("--")) throw new Error(fullUsage);
    const catalogOpts = new Map<string, string>();
    let includeTransitive = false;
    for (let i = 0; i < rest.length; i++) {
      const flag = rest[i]!;
      if (flag === "--transitive") {
        if (includeTransitive) throw new Error(fullUsage);
        includeTransitive = true;
        continue;
      }
      const value = rest[++i];
      if (
        (flag !== "--catalog" &&
          flag !== "--ohpm-registry" &&
          flag !== "--format") ||
        !value ||
        value.startsWith("--") ||
        catalogOpts.has(flag)
      ) {
        throw new Error(fullUsage);
      }
      catalogOpts.set(flag, value);
    }
    const catalogPath = catalogOpts.get("--catalog");
    const ohpmRegistryPath = catalogOpts.get("--ohpm-registry");
    const format = catalogOpts.get("--format") ?? "markdown";
    if (
      (!catalogPath && !ohpmRegistryPath) ||
      (format !== "markdown" && format !== "json")
    ) {
      throw new Error(fullUsage);
    }
    const catalog = catalogPath
      ? parseCatalogIndex(
          await readLocalUtf8(
            catalogPath,
            catalogInputByteLimit,
            "catalog index",
          ),
        )
      : null;
    const ohpmRegistry = ohpmRegistryPath
      ? parseOhpmRegistryIndex(
          await readLocalUtf8(
            ohpmRegistryPath,
            ohpmRegistryInputByteLimit,
            "OHPM registry index",
          ),
        )
      : null;
    let isDir = false;
    try {
      isDir = (await stat(subject)).isDirectory();
    } catch {
      isDir = false;
    }
    if (isDir) {
      const scan = await scanProject(subject, {
        os: "HarmonyOS",
        release: "7.0.0",
        runtime: "arkts",
      });
      const catRes = catalog
        ? lookupCatalogScan(catalog, scan, { includeTransitive })
        : null;
      const regRes = ohpmRegistry
        ? lookupOhpmRegistryScan(ohpmRegistry, scan, { includeTransitive })
        : null;
      console.log(renderCatalogOutput(format, catRes, regRes));
      return;
    }
    if (includeTransitive) {
      throw new Error(
        "--transitive requires a project directory rather than a single package name.",
      );
    }
    const validTarget =
      !subject.startsWith(".") &&
      !subject.startsWith("/") &&
      !subject.includes("\\") &&
      (catalog && !ohpmRegistry
        ? isValidPackageName(subject)
        : isValidOhpmQuery(subject));
    if (!validTarget) {
      throw new Error(
        `Invalid catalog target: expected an existing project directory or valid package name (${subject}).`,
      );
    }
    const catRes =
      catalog && isValidPackageName(subject)
        ? lookupCatalogPackage(catalog, subject)
        : null;
    const regRes = ohpmRegistry
      ? lookupOhpmRegistryPackage(ohpmRegistry, subject)
      : null;
    console.log(renderCatalogOutput(format, catRes, regRes));
    return;
  }
  if (args[0] === "knowledge-export") {
    const path = args[1];
    if (args.length !== 2 || !path || path.startsWith("--"))
      throw new Error(fullUsage);
    const { knowledgeSnapshotByteLimit, importKnowledge, exportKnowledge } =
      await import("@arkcompat/knowledge");
    const text = await readLocalUtf8(
      path,
      knowledgeSnapshotByteLimit,
      "knowledge snapshot",
    );
    process.stdout.write(exportKnowledge(importKnowledge(text)));
    return;
  }
  const [command, project, ...flags] = args;
  if (
    (command !== "scan" &&
      command !== "api-rules" &&
      command !== "explain" &&
      command !== "assess") ||
    !project ||
    project.startsWith("--")
  )
    throw new Error(fullUsage);
  const options = new Map<string, string>();
  const excludePatterns: string[] = [];
  let cumulativeApiLevel = false;
  let scanAssess = false;
  const allowedFlags =
    command === "api-rules"
      ? ["--runtime", "--release", "--api-level", "--rules", "--exclude"]
      : command === "explain"
        ? ["--runtime", "--release", "--api-level", "--finding-id"]
        : command === "assess"
          ? [
              "--runtime",
              "--release",
              "--api-level",
              "--rules",
              "--knowledge",
              "--as-of",
              "--ohpm-registry",
              "--format",
              "--lang",
              "--exclude",
            ]
          : [
              "--runtime",
              "--release",
              "--api-level",
              "--timeout-ms",
              "--format",
              "--lang",
              "--exclude",
            ];
  for (let i = 0; i < flags.length; i++) {
    const flag = flags[i]!;
    if (command === "assess" && flag === "--cumulative-api-level") {
      if (cumulativeApiLevel) throw new Error(fullUsage);
      cumulativeApiLevel = true;
      continue;
    }
    if (command === "scan" && flag === "--assess") {
      if (scanAssess) throw new Error(fullUsage);
      scanAssess = true;
      continue;
    }
    const value = flags[++i];
    if (
      !allowedFlags.includes(flag) ||
      value === undefined ||
      value.startsWith("--")
    )
      throw new Error(fullUsage);
    if (flag === "--exclude") {
      if (!value) throw new Error(fullUsage);
      excludePatterns.push(...value.split(","));
      continue;
    }
    if (!value || options.has(flag)) throw new Error(fullUsage);
    options.set(flag, value);
  }
  const runtime = options.get("--runtime");
  const release = options.get("--release");
  if (
    !runtime ||
    !release ||
    !["arkts", "arkweb", "react-native"].includes(runtime) ||
    (command === "scan" &&
      !["json", "markdown", "sarif", "summary"].includes(
        options.get("--format") ?? "json",
      )) ||
    (command === "assess" &&
      !["json", "markdown", "summary"].includes(
        options.get("--format") ?? "json",
      ))
  )
    throw new Error(fullUsage);
  const target: TargetProfile = {
    os: "HarmonyOS",
    release,
    runtime: runtime as TargetProfile["runtime"],
  };
  if (options.has("--api-level")) {
    const level = options.get("--api-level")!;
    if (!/^\d+$/.test(level)) throw new Error(fullUsage);
    target.apiLevel = Number(level);
  }
  let timeoutMs: number | undefined;
  if (options.has("--timeout-ms")) {
    const timeout = options.get("--timeout-ms")!;
    const parsed = Number(timeout);
    if (!/^\d+$/.test(timeout) || !Number.isSafeInteger(parsed))
      throw new Error(fullUsage);
    timeoutMs = parsed;
  }
  const scanOptions = {
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
    ...(excludePatterns.length ? { exclude: excludePatterns } : {}),
  };
  if (command === "assess" || (command === "scan" && scanAssess)) {
    const rulesPath =
      options.get("--rules") ??
      resolveBundledDataPath("rules/harmonyos-api-rules.json");
    const explicitKnowledgePath = options.get("--knowledge");
    const explicitAsOf = options.get("--as-of");
    if (
      (explicitKnowledgePath && !explicitAsOf) ||
      (!explicitKnowledgePath && explicitAsOf)
    ) {
      throw new Error(fullUsage);
    }
    if (cumulativeApiLevel && !explicitKnowledgePath) {
      throw new Error(fullUsage);
    }
    const knowledgePath =
      explicitKnowledgePath ??
      resolveBundledDataPath("knowledge/package-compatibility.json");
    const format = options.get("--format") ?? "json";
    const lang = parseLang(options.get("--lang"));
    if (format === "sarif") throw new Error(fullUsage);
    const ohpmRegistryPath =
      options.get("--ohpm-registry") ??
      (format === "markdown"
        ? resolveBundledDataPath("catalog/ohpm-registry-index.json")
        : undefined);
    const rulesText = rulesPath
      ? await readLocalUtf8(
          rulesPath,
          apiRuleSnapshotByteLimit,
          "API rule snapshot",
        )
      : undefined;
    const ohpmRegistry = ohpmRegistryPath
      ? parseOhpmRegistryIndex(
          await readLocalUtf8(
            ohpmRegistryPath,
            ohpmRegistryInputByteLimit,
            "OHPM registry index",
          ),
        )
      : undefined;
    let asOf = explicitAsOf;
    let knowledge;
    if (knowledgePath) {
      if (!asOf) {
        const { knowledgeSnapshotByteLimit } =
          await import("@arkcompat/knowledge");
        const rawKb = await readLocalUtf8(
          knowledgePath,
          knowledgeSnapshotByteLimit,
          "knowledge snapshot",
        );
        const parsedKb = JSON.parse(rawKb) as { generatedAt?: unknown };
        asOf =
          typeof parsedKb.generatedAt === "string"
            ? parsedKb.generatedAt
            : new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
      }
      const { loadKnowledgeStore } = await import("@arkcompat/knowledge");
      knowledge = await loadKnowledgeStore(knowledgePath, asOf, {
        cumulativeApiLevel,
      });
    }
    const scan = await scanProject(project, target, scanOptions);
    const tsconfigAliases = collectTsconfigAliasPatterns(project);
    const report = assessReport(scan, {
      ...(rulesText === undefined ? {} : { rulesText }),
      ...(knowledge === undefined ? {} : { knowledge }),
      ...(asOf === undefined ? {} : { asOf }),
      ...(tsconfigAliases.length ? { tsconfigAliases } : {}),
      enableHeuristics: true,
      projectDir: project,
    });
    if (ohpmRegistry && format !== "summary") {
      const gap = matchUnknownDependenciesInOhpmRegistry(
        ohpmRegistry,
        report.dependencies,
      );
      if (format === "markdown") {
        console.log(
          `${formatAssessmentReport(report, "markdown", lang)}\n\n${formatUnknownOhpmGapMarkdown(gap, lang)}`,
        );
      } else {
        console.log(
          JSON.stringify(
            {
              ...report,
              ohpmGapLookup: gap,
            },
            null,
            2,
          ),
        );
      }
      return;
    }
    console.log(
      format === "summary"
        ? formatReportSummary(buildAssessmentSummary(report), "markdown", lang)
        : formatAssessmentReport(
            report,
            format as AssessmentReportFormat,
            lang,
          ),
    );
    return;
  }
  if (command === "api-rules") {
    const snapshot = options.get("--rules");
    if (!snapshot) throw new Error(fullUsage);
    const text = await readLocalUtf8(
      snapshot,
      apiRuleSnapshotByteLimit,
      "API rule snapshot",
    );
    console.log(
      JSON.stringify(
        evaluateApiRules(await scanProject(project, target, scanOptions), text),
        null,
        2,
      ),
    );
    return;
  }
  if (command === "explain") {
    const findingId = options.get("--finding-id");
    if (!findingId || !/^[a-f0-9]{64}$/.test(findingId))
      throw new Error(fullUsage);
    console.log(
      JSON.stringify(
        explainFinding(await scanProject(project, target), findingId),
        null,
        2,
      ),
    );
    return;
  }
  const format = options.get("--format") ?? "json";
  const lang = parseLang(options.get("--lang"));
  const report = await scanProject(project, target, scanOptions);
  console.log(
    format === "summary"
      ? formatReportSummary(buildScanSummary(report), "markdown", lang)
      : formatReport(report, format as ReportFormat, lang),
  );
}
try {
  await main(process.argv.slice(2));
} catch (error) {
  // Filesystem errors include absolute paths; expose only stable codes for them.
  const message =
    error instanceof Error
      ? "code" in error
        ? `Filesystem error: ${String(error.code)}`
        : error.message
      : "Scan failed";
  console.error(message);
  process.exitCode = 1;
}
