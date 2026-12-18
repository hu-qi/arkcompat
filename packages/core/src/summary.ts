import type {
  AssessmentReport,
  DependencyEdge,
  ScanReport,
  TargetProfile,
} from "@arkcompat/contracts";

export const reportInputByteLimit = 32 * 1024 * 1024;

export interface CountEntry {
  key: string;
  count: number;
}

export interface ScanSummary {
  kind: "scan";
  schemaVersion: ScanReport["schemaVersion"];
  scannerVersion: string;
  target: TargetProfile;
  snapshots: ScanReport["snapshots"];
  coverage: {
    dependencyGraph: ScanReport["coverage"]["dependencyGraph"];
    compatibility: ScanReport["coverage"]["compatibility"];
    sourceFiles: number;
  };
  dependencies: {
    declaredTotal: number;
    declaredBySection: CountEntry[];
    graphSource: ScanReport["dependencyGraph"]["source"];
    lockfileVersion: number | null;
    uniqueNodes: number;
    linkNodes: number;
    edgesTotal: number;
    edgesByResolution: Record<DependencyEdge["resolution"], number>;
  };
  modules: {
    total: number;
    byKind: CountEntry[];
  };
  source: {
    referencesTotal: number;
    apiUsagesTotal: number;
    topApiModules: CountEntry[];
  };
  findings: {
    total: number;
    byRuleId: CountEntry[];
    byStatus: CountEntry[];
    unknownReason: string;
  };
  limitations: {
    total: number;
    byCode: CountEntry[];
  };
  nextSteps: string[];
}

export interface AssessmentSummary {
  kind: "assessment";
  schemaVersion: AssessmentReport["schemaVersion"];
  scannerVersion: string;
  target: TargetProfile;
  snapshots: AssessmentReport["snapshots"];
  dependencies: AssessmentReport["summary"]["dependencies"] & {
    excludedByReason: CountEntry[];
    candidateHits: number;
    topSubstitutes: {
      packageName: string;
      substitute: string;
      relation: "full" | "partial";
    }[];
  };
  apis: AssessmentReport["summary"]["apis"] & {
    unknownByReason: CountEntry[];
    topRiskModules: CountEntry[];
  };
  limitations: {
    total: number;
    byCode: CountEntry[];
  };
  nextSteps: string[];
}

export type ReportSummary = ScanSummary | AssessmentSummary;
export type SummaryOutputFormat = "json" | "markdown";

function sortCounts(map: Map<string, number>, limit?: number): CountEntry[] {
  const entries = [...map.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  return limit === undefined ? entries : entries.slice(0, limit);
}

function countBy<T>(
  items: readonly T[],
  keyFn: (item: T) => string,
  limit?: number,
): CountEntry[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyFn(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return sortCounts(counts, limit);
}

function escapeMarkdown(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
  };
  return value
    .replace(/[&<>]/g, (ch) => entities[ch]!)
    .replace(
      /[\u0000-\u001f\u007f-\u009f]/g,
      (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`,
    )
    .replace(/[\\`*_{}[\]()#+.!|~-]/g, "\\$&");
}

function formatTarget(target: TargetProfile): string {
  return `${target.os} ${target.release} / ${target.runtime} / API ${target.apiLevel ?? "unspecified"}`;
}

function escapeInlineCode(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
    .replaceAll("`", "'");
}

function buildAssessCommand(target: TargetProfile): string {
  const safeRuntime = ["arkts", "arkweb", "react-native"].includes(
    target.runtime,
  )
    ? target.runtime
    : "arkts";
  const safeRelease = /^\d+\.\d+\.\d+$/.test(target.release)
    ? target.release
    : "6.0.0";
  const apiFlag =
    typeof target.apiLevel === "number" && Number.isInteger(target.apiLevel)
      ? ` --api-level ${target.apiLevel}`
      : "";
  return (
    `arkcompat assess <project> --runtime ${safeRuntime}` +
    ` --release ${safeRelease}${apiFlag}` +
    " --rules data/rules/harmonyos-6.0-api20-rules.json" +
    " --knowledge data/knowledge/curated-provenance-snapshot.json" +
    " --as-of <UTC-ISO> --format summary"
  );
}

/** Deterministic executive summary for a canonical ScanReport. */
export function buildScanSummary(report: ScanReport): ScanSummary {
  const edgesByResolution: Record<DependencyEdge["resolution"], number> = {
    locked: 0,
    mismatch: 0,
    missing: 0,
    unsupported: 0,
  };
  for (const edge of report.dependencyGraph.edges) {
    edgesByResolution[edge.resolution]++;
  }

  const modules = report.modules ?? [];
  const nextSteps: string[] = [
    `Inventory-only scan: rules=${report.snapshots.rules}, knowledge=${report.snapshots.knowledge}. All findings remain 'unknown' until evaluated against rule/knowledge snapshots.`,
    "Run assessment with rules and knowledge snapshots (see command below).",
  ];
  if (report.target.apiLevel === undefined) {
    nextSteps.push(
      "Specify --api-level (e.g. 20 or 26) so target-aware API rules can match.",
    );
  }
  if (edgesByResolution.mismatch > 0) {
    nextSteps.push(
      `Inspect ${edgesByResolution.mismatch} lockfile edge(s) with semver mismatch.`,
    );
  }
  if (edgesByResolution.missing > 0) {
    nextSteps.push(
      `Inspect ${edgesByResolution.missing} missing lockfile edge(s) before migration.`,
    );
  }

  return {
    kind: "scan",
    schemaVersion: report.schemaVersion,
    scannerVersion: report.scannerVersion,
    target: report.target,
    snapshots: report.snapshots,
    coverage: {
      dependencyGraph: report.coverage.dependencyGraph,
      compatibility: report.coverage.compatibility,
      sourceFiles: report.coverage.sourceFiles,
    },
    dependencies: {
      declaredTotal: report.dependencies.length,
      declaredBySection: countBy(report.dependencies, (d) => d.section),
      graphSource: report.dependencyGraph.source,
      lockfileVersion: report.dependencyGraph.lockfileVersion,
      uniqueNodes: report.dependencyGraph.nodes.length,
      linkNodes: report.dependencyGraph.nodes.filter((n) => n.link).length,
      edgesTotal: report.dependencyGraph.edges.length,
      edgesByResolution,
    },
    modules: {
      total: modules.length,
      byKind: countBy(modules, (m) => m.kind),
    },
    source: {
      referencesTotal: report.references.length,
      apiUsagesTotal: report.apiUsages.length,
      topApiModules: countBy(report.apiUsages, (u) => u.module, 10),
    },
    findings: {
      total: report.findings.length,
      byRuleId: countBy(report.findings, (f) => f.ruleId),
      byStatus: countBy(report.findings, (f) => f.status),
      unknownReason:
        "inventory-only: no compatibility rules or knowledge snapshots evaluated",
    },
    limitations: {
      total: report.coverage.limitations.length,
      byCode: countBy(report.coverage.limitations, (l) => l.code),
    },
    nextSteps,
  };
}

/** Deterministic executive summary for a canonical AssessmentReport. */
export function buildAssessmentSummary(
  report: AssessmentReport,
): AssessmentSummary {
  const excludedReasons = new Map<string, number>();
  let candidateHits = 0;
  for (const dep of report.dependencies) {
    let hasNotReviewed = false;
    for (const record of dep.excludedRecordReasons) {
      for (const reason of record.reasons) {
        excludedReasons.set(reason, (excludedReasons.get(reason) ?? 0) + 1);
        if (reason === "not-reviewed") hasNotReviewed = true;
      }
    }
    if (dep.classification === "unknown" && hasNotReviewed) {
      candidateHits++;
    }
  }

  const topSubstitutes = report.dependencies
    .filter((d) => d.replacement !== null)
    .map((d) => ({
      packageName: d.name,
      substitute: `${d.replacement!.registry}:${d.replacement!.name} (${d.replacement!.versionRange})`,
      relation: d.replacement!.relation,
    }))
    .sort(
      (a, b) =>
        a.packageName.localeCompare(b.packageName) ||
        a.substitute.localeCompare(b.substitute),
    )
    .slice(0, 10);

  const riskApis = report.apiAssessments.filter((a) => a.status !== "unknown");
  const unknownApis = report.apiAssessments.filter(
    (a) => a.status === "unknown",
  );

  const nextSteps: string[] = [];
  if (report.snapshots.rules === "none") {
    nextSteps.push(
      "No API rules snapshot loaded: pass --rules <snapshot.json> to classify observed API calls.",
    );
  }
  if (report.snapshots.knowledge === "none") {
    nextSteps.push(
      "No knowledge snapshot loaded: pass --knowledge <snapshot.json> --as-of <UTC-ISO> to match reviewed replacements.",
    );
  }
  if (report.target.apiLevel === undefined) {
    nextSteps.push(
      "No --api-level provided: API assessments default to 'unknown' (missing-api-level).",
    );
  }
  if (candidateHits > 0) {
    nextSteps.push(
      `${candidateHits} dependency/dependencies matched unreviewed candidate record(s); human review and runtime evidence are required before promoting to recommended-substitute.`,
    );
  }
  if (report.summary.apis.incompatible > 0) {
    nextSteps.push(
      `Address ${report.summary.apis.incompatible} incompatible API usage(s) flagged by static rules and verify in target HarmonyOS runtime.`,
    );
  }
  if (nextSteps.length === 0) {
    nextSteps.push(
      "Static assessment complete. Validate findings and unknown items in the target HarmonyOS runtime before release.",
    );
  }

  return {
    kind: "assessment",
    schemaVersion: report.schemaVersion,
    scannerVersion: report.scannerVersion,
    target: report.target,
    snapshots: report.snapshots,
    dependencies: {
      ...report.summary.dependencies,
      excludedByReason: sortCounts(excludedReasons),
      candidateHits,
      topSubstitutes,
    },
    apis: {
      ...report.summary.apis,
      unknownByReason: countBy(unknownApis, (a) => a.reason ?? "unspecified"),
      topRiskModules: countBy(riskApis, (a) => a.module, 10),
    },
    limitations: {
      total: report.limitations.length,
      byCode: countBy(report.limitations, (l) => l.code),
    },
    nextSteps,
  };
}

/** Format a ScanSummary or AssessmentSummary as concise, readable Markdown. */
export function formatSummaryMarkdown(summary: ReportSummary): string {
  const lines: string[] = [];
  if (summary.kind === "scan") {
    lines.push(
      "# ArkCompat Scan Summary",
      "",
      "> **Inventory only**: compatibility has not been evaluated. All findings remain `unknown` until rules/knowledge snapshots are applied.",
      "",
      "## Overview",
      "",
      "| Field | Value |",
      "| --- | --- |",
      `| Target | ${escapeMarkdown(formatTarget(summary.target))} |`,
      `| Scanner / Schema | ${escapeMarkdown(summary.scannerVersion)} / ${escapeMarkdown(summary.schemaVersion)} |`,
      `| Snapshots | rules: ${escapeMarkdown(summary.snapshots.rules)}, knowledge: ${escapeMarkdown(summary.snapshots.knowledge)} |`,
      `| Graph Coverage | ${escapeMarkdown(summary.coverage.dependencyGraph)} |`,
      `| Source Files Scanned | ${summary.coverage.sourceFiles} |`,
      `| Declared Dependencies | ${summary.dependencies.declaredTotal} |`,
      `| Lockfile Nodes / Edges | ${summary.dependencies.uniqueNodes} / ${summary.dependencies.edgesTotal} |`,
      `| Workspace Modules | ${summary.modules.total} |`,
      `| Module References / API Usages | ${summary.source.referencesTotal} / ${summary.source.apiUsagesTotal} |`,
      `| Findings Total | ${summary.findings.total} |`,
      `| Limitations Total | ${summary.limitations.total} |`,
      "",
      "## Dependency Graph Resolution",
      "",
      "| Resolution | Edges |",
      "| --- | ---: |",
      `| locked | ${summary.dependencies.edgesByResolution.locked} |`,
      `| mismatch | ${summary.dependencies.edgesByResolution.mismatch} |`,
      `| missing | ${summary.dependencies.edgesByResolution.missing} |`,
      `| unsupported | ${summary.dependencies.edgesByResolution.unsupported} |`,
      "",
      "## Findings by Rule",
      "",
    );
    if (!summary.findings.byRuleId.length) {
      lines.push("No inventory findings recorded.");
    } else {
      lines.push("| Rule ID | Count | Status |", "| --- | ---: | --- |");
      for (const entry of summary.findings.byRuleId) {
        lines.push(
          `| ${escapeMarkdown(entry.key)} | ${entry.count} | unknown |`,
        );
      }
    }
    lines.push("", "## Top Imported API Modules", "");
    if (!summary.source.topApiModules.length) {
      lines.push("No imported API usages recorded.");
    } else {
      lines.push("| Module | Usages |", "| --- | ---: |");
      for (const entry of summary.source.topApiModules) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
    }
    lines.push("");
  } else {
    const rulesDesc =
      summary.snapshots.rules === "none"
        ? "none"
        : `${summary.snapshots.rules.id} (${summary.snapshots.rules.sha256.slice(0, 12)})`;
    const knowledgeDesc =
      summary.snapshots.knowledge === "none"
        ? "none"
        : `${summary.snapshots.knowledge.id} (${summary.snapshots.knowledge.sha256.slice(0, 12)}, asOf ${summary.snapshots.knowledge.asOf})`;
    lines.push(
      "# ArkCompat Assessment Summary",
      "",
      "## Overview",
      "",
      "| Field | Value |",
      "| --- | --- |",
      `| Target | ${escapeMarkdown(formatTarget(summary.target))} |`,
      `| Scanner / Schema | ${escapeMarkdown(summary.scannerVersion)} / ${escapeMarkdown(summary.schemaVersion)} |`,
      `| Rules Snapshot | ${escapeMarkdown(rulesDesc)} |`,
      `| Knowledge Snapshot | ${escapeMarkdown(knowledgeDesc)} |`,
      "",
      "## Dependency Classification",
      "",
      "| Category | Count |",
      "| --- | ---: |",
      `| Total declared | ${summary.dependencies.total} |`,
      `| Recommended substitutes (reviewed) | ${summary.dependencies.recommendedSubstitutes} |`,
      `| OHPM release | ${summary.dependencies.ohpmRelease} |`,
      `| GitCode port | ${summary.dependencies.gitcodePort} |`,
      `| Pure JS usable | ${summary.dependencies.pureJs} |`,
      `| Missing port | ${summary.dependencies.missingPort} |`,
      `| Unknown (incl. ${summary.dependencies.candidateHits} unreviewed candidate hit(s)) | ${summary.dependencies.unknown} |`,
      "",
    );
    if (summary.dependencies.topSubstitutes.length > 0) {
      lines.push(
        "### Reviewed Substitutes",
        "",
        "| Package | Substitute | Relation |",
        "| --- | --- | --- |",
      );
      for (const item of summary.dependencies.topSubstitutes) {
        lines.push(
          `| ${escapeMarkdown(item.packageName)} | ${escapeMarkdown(item.substitute)} | ${item.relation} |`,
        );
      }
      lines.push("");
    }
    if (summary.dependencies.excludedByReason.length > 0) {
      lines.push(
        "### Excluded Knowledge Record Reasons",
        "",
        "| Reason | Occurrences |",
        "| --- | ---: |",
      );
      for (const entry of summary.dependencies.excludedByReason) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
      lines.push("");
    }
    lines.push(
      "## API Assessment",
      "",
      "| Status | Count |",
      "| --- | ---: |",
      `| Total observed | ${summary.apis.total} |`,
      `| incompatible | ${summary.apis.incompatible} |`,
      `| conditional | ${summary.apis.conditional} |`,
      `| potential-risk | ${summary.apis.potentialRisk} |`,
      `| unknown | ${summary.apis.unknown} |`,
      "",
    );
    if (summary.apis.unknownByReason.length > 0) {
      lines.push(
        "### Unknown API Reasons",
        "",
        "| Reason | Count |",
        "| --- | ---: |",
      );
      for (const entry of summary.apis.unknownByReason) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
      lines.push("");
    }
    if (summary.apis.topRiskModules.length > 0) {
      lines.push(
        "### Top Risk API Modules",
        "",
        "| Module | Findings |",
        "| --- | ---: |",
      );
      for (const entry of summary.apis.topRiskModules) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
      lines.push("");
    }
  }

  lines.push("## Limitations", "");
  if (!summary.limitations.byCode.length) {
    lines.push("None reported. This does not establish compatibility.");
  } else {
    lines.push("| Code | Count |", "| --- | ---: |");
    for (const entry of summary.limitations.byCode) {
      lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
    }
  }

  lines.push("", "## Recommended Next Steps", "");
  for (const step of summary.nextSteps) {
    lines.push(`- ${escapeMarkdown(step)}`);
  }
  if (summary.kind === "scan") {
    lines.push(
      "",
      "```sh",
      escapeInlineCode(buildAssessCommand(summary.target)),
      "```",
    );
  }
  return lines.join("\n");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isScanReport(value: unknown): value is ScanReport {
  return (
    isRecord(value) &&
    value.schemaVersion === "0.12.0" &&
    typeof value.scannerVersion === "string" &&
    isRecord(value.target) &&
    typeof value.target.os === "string" &&
    typeof value.target.release === "string" &&
    typeof value.target.runtime === "string" &&
    isRecord(value.snapshots) &&
    Array.isArray(value.dependencies) &&
    isRecord(value.dependencyGraph) &&
    Array.isArray(value.dependencyGraph.nodes) &&
    Array.isArray(value.dependencyGraph.edges) &&
    Array.isArray(value.references) &&
    Array.isArray(value.apiUsages) &&
    Array.isArray(value.findings) &&
    isRecord(value.coverage) &&
    Array.isArray(value.coverage.limitations)
  );
}

function isAssessmentReport(value: unknown): value is AssessmentReport {
  return (
    isRecord(value) &&
    value.schemaVersion === "0.1.0" &&
    typeof value.scannerVersion === "string" &&
    isRecord(value.target) &&
    typeof value.target.os === "string" &&
    typeof value.target.release === "string" &&
    typeof value.target.runtime === "string" &&
    isRecord(value.snapshots) &&
    Array.isArray(value.dependencies) &&
    Array.isArray(value.apiAssessments) &&
    isRecord(value.summary) &&
    isRecord(value.summary.dependencies) &&
    isRecord(value.summary.apis) &&
    Array.isArray(value.limitations)
  );
}

/** Parse a bounded canonical ScanReport or AssessmentReport JSON string and summarize it. */
export function summarizeReportJson(rawJson: string): ReportSummary {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid report JSON: failed to parse input.");
  }
  if (isScanReport(parsed)) return buildScanSummary(parsed);
  if (isAssessmentReport(parsed)) return buildAssessmentSummary(parsed);
  throw new Error(
    "Unsupported report format: expected canonical ScanReport (schema 0.12.0) or AssessmentReport (schema 0.1.0).",
  );
}

export function formatReportSummary(
  summary: ReportSummary,
  format: SummaryOutputFormat = "markdown",
): string {
  if (format === "json") return JSON.stringify(summary, null, 2);
  if (format === "markdown") return formatSummaryMarkdown(summary);
  throw new Error("Unsupported summary format");
}
