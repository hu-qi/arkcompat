import type {
  AdvisoryTriage,
  AssessmentReport,
  DependencyEdge,
  ScanReport,
  TargetProfile,
} from "@arkcompat/contracts";

export const reportInputByteLimit = 64 * 1024 * 1024;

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
  advisoryTriage?: AdvisoryTriage["summary"];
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
    " --rules data/rules/harmonyos-api-rules.json" +
    " --knowledge data/knowledge/package-compatibility.json" +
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
  if (
    report.advisoryTriage &&
    (report.advisoryTriage.summary.triagedRuntimeDeps > 0 ||
      report.advisoryTriage.summary.triagedExternalApiCalls > 0)
  ) {
    const s = report.advisoryTriage.summary;
    nextSteps.push(
      `Advisory triage (unreviewed structural heuristics, not verified) classified ${s.triagedRuntimeDeps}/${s.totalUnknownRuntimeDeps} unknown runtime dep(s) and ${s.triagedExternalApiCalls}/${s.totalUnknownExternalApiCalls} unknown external API call(s); ${s.unclassifiedRuntimeDeps} dep(s) and ${s.unclassifiedExternalApiCalls} API call(s) remain unclassified residual.`,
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
    ...(report.advisoryTriage
      ? { advisoryTriage: report.advisoryTriage.summary }
      : {}),
    limitations: {
      total: report.limitations.length,
      byCode: countBy(report.limitations, (l) => l.code),
    },
    nextSteps,
  };
}

import type { ReportLanguage } from "./reports.js";

/** Format a ScanSummary or AssessmentSummary as concise, readable Markdown. */
export function formatSummaryMarkdown(
  summary: ReportSummary,
  lang: ReportLanguage = "en",
): string {
  const zh = lang === "zh-CN";
  const lines: string[] = [];
  if (summary.kind === "scan") {
    lines.push(
      zh ? "# ArkCompat 扫描摘要" : "# ArkCompat Scan Summary",
      "",
      zh
        ? "> **仅清单**：尚未执行兼容性评估，套用规则/知识库前所有条目标记为 `unknown`。"
        : "> **Inventory only**: compatibility has not been evaluated. All findings remain `unknown` until rules/knowledge snapshots are applied.",
      "",
      zh ? "## 概览" : "## Overview",
      "",
      zh ? "| 字段 | 值 |" : "| Field | Value |",
      "| --- | --- |",
      `| ${zh ? "目标环境" : "Target"} | ${escapeMarkdown(formatTarget(summary.target))} |`,
      `| ${zh ? "扫描器 / Schema" : "Scanner / Schema"} | ${escapeMarkdown(summary.scannerVersion)} / ${escapeMarkdown(summary.schemaVersion)} |`,
      `| ${zh ? "快照" : "Snapshots"} | rules: ${escapeMarkdown(summary.snapshots.rules)}, knowledge: ${escapeMarkdown(summary.snapshots.knowledge)} |`,
      `| ${zh ? "依赖图覆盖" : "Graph Coverage"} | ${escapeMarkdown(summary.coverage.dependencyGraph)} |`,
      `| ${zh ? "已扫描源码文件" : "Source Files Scanned"} | ${summary.coverage.sourceFiles} |`,
      `| ${zh ? "声明依赖总数" : "Declared Dependencies"} | ${summary.dependencies.declaredTotal} |`,
      `| ${zh ? "锁文件节点 / 边" : "Lockfile Nodes / Edges"} | ${summary.dependencies.uniqueNodes} / ${summary.dependencies.edgesTotal} |`,
      `| ${zh ? "Workspace 模块" : "Workspace Modules"} | ${summary.modules.total} |`,
      `| ${zh ? "模块引用 / API 调用" : "Module References / API Usages"} | ${summary.source.referencesTotal} / ${summary.source.apiUsagesTotal} |`,
      `| ${zh ? "发现条目总数" : "Findings Total"} | ${summary.findings.total} |`,
      `| ${zh ? "限制条目总数" : "Limitations Total"} | ${summary.limitations.total} |`,
      "",
      zh ? "## 依赖图解析分布" : "## Dependency Graph Resolution",
      "",
      zh ? "| 解析状态 | 边数 |" : "| Resolution | Edges |",
      "| --- | ---: |",
      `| locked | ${summary.dependencies.edgesByResolution.locked} |`,
      `| mismatch | ${summary.dependencies.edgesByResolution.mismatch} |`,
      `| missing | ${summary.dependencies.edgesByResolution.missing} |`,
      `| unsupported | ${summary.dependencies.edgesByResolution.unsupported} |`,
      "",
      zh ? "## 按规则统计发现" : "## Findings by Rule",
      "",
    );
    if (!summary.findings.byRuleId.length) {
      lines.push(
        zh ? "未记录清单发现条目。" : "No inventory findings recorded.",
      );
    } else {
      lines.push(
        zh ? "| 规则 ID | 数量 | 状态 |" : "| Rule ID | Count | Status |",
        "| --- | ---: | --- |",
      );
      for (const entry of summary.findings.byRuleId) {
        lines.push(
          `| ${escapeMarkdown(entry.key)} | ${entry.count} | unknown |`,
        );
      }
    }
    lines.push(
      "",
      zh ? "## 高频导入 API 模块" : "## Top Imported API Modules",
      "",
    );
    if (!summary.source.topApiModules.length) {
      lines.push(
        zh ? "未记录外部 API 调用。" : "No imported API usages recorded.",
      );
    } else {
      lines.push(
        zh ? "| 模块 | 调用次数 |" : "| Module | Usages |",
        "| --- | ---: |",
      );
      for (const entry of summary.source.topApiModules) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
    }
    lines.push("");
  } else {
    const rulesDesc =
      summary.snapshots.rules === "none"
        ? zh
          ? "无"
          : "none"
        : `${summary.snapshots.rules.id} (${summary.snapshots.rules.sha256.slice(0, 12)})`;
    const knowledgeDesc =
      summary.snapshots.knowledge === "none"
        ? zh
          ? "无"
          : "none"
        : `${summary.snapshots.knowledge.id} (${summary.snapshots.knowledge.sha256.slice(0, 12)}, asOf ${summary.snapshots.knowledge.asOf})`;
    lines.push(
      zh ? "# ArkCompat 评估摘要" : "# ArkCompat Assessment Summary",
      "",
      zh ? "## 概览" : "## Overview",
      "",
      zh ? "| 字段 | 值 |" : "| Field | Value |",
      "| --- | --- |",
      `| ${zh ? "目标环境" : "Target"} | ${escapeMarkdown(formatTarget(summary.target))} |`,
      `| ${zh ? "扫描器 / Schema" : "Scanner / Schema"} | ${escapeMarkdown(summary.scannerVersion)} / ${escapeMarkdown(summary.schemaVersion)} |`,
      `| ${zh ? "规则快照" : "Rules Snapshot"} | ${escapeMarkdown(rulesDesc)} |`,
      `| ${zh ? "知识快照" : "Knowledge Snapshot"} | ${escapeMarkdown(knowledgeDesc)} |`,
      "",
      zh ? "## 依赖分类统计" : "## Dependency Classification",
      "",
      zh ? "| 分类 | 数量 |" : "| Category | Count |",
      "| --- | ---: |",
      `| ${zh ? "声明依赖总计" : "Total declared"} | ${summary.dependencies.total} |`,
      `| ${zh ? "推荐替代（已核验）" : "Recommended substitutes (reviewed)"} | ${summary.dependencies.recommendedSubstitutes} |`,
      `| OHPM release | ${summary.dependencies.ohpmRelease} |`,
      `| GitCode port | ${summary.dependencies.gitcodePort} |`,
      `| Pure JS usable | ${summary.dependencies.pureJs} |`,
      `| Missing port | ${summary.dependencies.missingPort} |`,
      `| Unknown (incl. ${summary.dependencies.candidateHits} unreviewed candidate hit(s)) | ${summary.dependencies.unknown} |`,
      "",
    );
    if (summary.dependencies.topSubstitutes.length > 0) {
      lines.push(
        zh ? "### 已核验替代包" : "### Reviewed Substitutes",
        "",
        zh ? "| 包名 | 替代包 | 关系 |" : "| Package | Substitute | Relation |",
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
        zh ? "### 排除的知识记录原因" : "### Excluded Knowledge Record Reasons",
        "",
        zh ? "| 原因 | 次数 |" : "| Reason | Occurrences |",
        "| --- | ---: |",
      );
      for (const entry of summary.dependencies.excludedByReason) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
      lines.push("");
    }
    lines.push(
      zh ? "## API 调用评估" : "## API Assessment",
      "",
      zh ? "| 状态 | 数量 |" : "| Status | Count |",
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
        zh ? "### 未知 API 原因" : "### Unknown API Reasons",
        "",
        zh ? "| 原因 | 数量 |" : "| Reason | Count |",
        "| --- | ---: |",
      );
      for (const entry of summary.apis.unknownByReason) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
      lines.push("");
    }
    if (summary.apis.topRiskModules.length > 0) {
      lines.push(
        zh ? "### 高频风险 API 模块" : "### Top Risk API Modules",
        "",
        zh ? "| 模块 | 发现数 |" : "| Module | Findings |",
        "| --- | ---: |",
      );
      for (const entry of summary.apis.topRiskModules) {
        lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
      }
      lines.push("");
    }
    if (summary.advisoryTriage) {
      const t = summary.advisoryTriage;
      lines.push(
        zh
          ? "### 结构化启发式分流（未人工复核，非已验证结论）"
          : "### Advisory Triage (Unreviewed Structural Heuristics)",
        "",
        zh
          ? "| 指标 | 已分流 | 未分类残余 | 总计 |"
          : "| Scope | Triaged | Residual Unclassified | Total |",
        "| --- | ---: | ---: | ---: |",
        `| ${zh ? "运行时 unknown 依赖" : "Unknown runtime deps"} | ${t.triagedRuntimeDeps} | ${t.unclassifiedRuntimeDeps} | ${t.totalUnknownRuntimeDeps} |`,
        `| ${zh ? "外部 unknown API 调用" : "Unknown external API calls"} | ${t.triagedExternalApiCalls} | ${t.unclassifiedExternalApiCalls} | ${t.totalUnknownExternalApiCalls} |`,
        "",
      );
      if (t.byTier.length > 0) {
        lines.push(
          zh ? "| 证据层级 | API 调用数 |" : "| Evidence Tier | API Calls |",
          "| --- | ---: |",
        );
        for (const entry of t.byTier) {
          lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
        }
        lines.push("");
      }
      if (t.byCategory.length > 0) {
        lines.push(
          zh
            ? "| 启发式类别 | API 调用数 |"
            : "| Heuristic Category | API Calls |",
          "| --- | ---: |",
        );
        for (const entry of t.byCategory) {
          lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
        }
        lines.push("");
      }
    }
  }

  lines.push(zh ? "## 评估限制" : "## Limitations", "");
  if (!summary.limitations.byCode.length) {
    lines.push(
      zh
        ? "无报告限制（不代表已验证兼容）。"
        : "None reported. This does not establish compatibility.",
    );
  } else {
    lines.push(zh ? "| 代码 | 数量 |" : "| Code | Count |", "| --- | ---: |");
    for (const entry of summary.limitations.byCode) {
      lines.push(`| ${escapeMarkdown(entry.key)} | ${entry.count} |`);
    }
  }

  lines.push("", zh ? "## 建议后续步骤" : "## Recommended Next Steps", "");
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
  lang: ReportLanguage = "en",
): string {
  if (format === "json") return JSON.stringify(summary, null, 2);
  if (format === "markdown") return formatSummaryMarkdown(summary, lang);
  throw new Error("Unsupported summary format");
}
