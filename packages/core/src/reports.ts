import type { AssessmentReport, ScanReport } from "@arkcompat/contracts";

export type ReportFormat = "json" | "markdown" | "sarif";
export type AssessmentReportFormat = "json" | "markdown";
export type ReportLanguage = "en" | "zh-CN";

function markdown(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
  };
  return value
    .replace(/[&<>]/g, (character) => entities[character]!)
    .replace(
      /[\u0000-\u001f\u007f-\u009f]/g,
      (character) =>
        `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
    )
    .replace(/[\\`*_{}[\]()#+.!|~-]/g, "\\$&");
}
function artifactUri(path: string): string {
  if (
    !path ||
    path.startsWith("/") ||
    path.includes("\\") ||
    /^[A-Za-z][A-Za-z\d+.-]*:/.test(path) ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  )
    throw new Error("Report location must be a relative scan path");
  return path
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/** Pure adapters for canonical inventory reports; no source, network or filesystem reads. */
export function formatReport(
  report: ScanReport,
  format: ReportFormat = "json",
  lang: ReportLanguage = "en",
): string {
  if (format === "json") return JSON.stringify(report, null, 2);
  if (format === "markdown") {
    const zh = lang === "zh-CN";
    const lines = zh
      ? [
          "# ArkCompat 扫描报告",
          "",
          "仅包含依赖与调用清单：尚未进行兼容性评估，请使用 `assess` 或 `scan --assess` 获取兼容性结论。",
          "",
          `目标环境：${markdown(report.target.os)} ${markdown(report.target.release)} / ${markdown(report.target.runtime)} / API ${report.target.apiLevel ?? "未指定"}`,
          `扫描器：${markdown(report.scannerVersion)}；Schema：${markdown(report.schemaVersion)}；规则：${markdown(report.snapshots.rules)}；知识库：${markdown(report.snapshots.knowledge)}`,
          `覆盖度：${markdown(report.coverage.dependencyGraph)}；源码文件数：${report.coverage.sourceFiles}；兼容性：${markdown(report.coverage.compatibility)}`,
          "",
          "## 发现清单",
          "",
        ]
      : [
          "# ArkCompat scan report",
          "",
          "Inventory only: compatibility has not been evaluated. No verified replacement is available from this report.",
          "",
          `Target: ${markdown(report.target.os)} ${markdown(report.target.release)} / ${markdown(report.target.runtime)} / API ${report.target.apiLevel ?? "unspecified"}`,
          `Scanner: ${markdown(report.scannerVersion)}; schema: ${markdown(report.schemaVersion)}; rules: ${markdown(report.snapshots.rules)}; knowledge: ${markdown(report.snapshots.knowledge)}`,
          `Coverage: ${markdown(report.coverage.dependencyGraph)}; source files: ${report.coverage.sourceFiles}; compatibility: ${markdown(report.coverage.compatibility)}`,
          "",
          "## Findings",
          "",
        ];
    if (!report.findings.length)
      lines.push(
        zh
          ? "未发现清单条目（这不代表项目已兼容）。"
          : "No inventory findings. This does not establish compatibility.",
      );
    else {
      lines.push(
        zh
          ? "| ID | 规则 | 状态 | 严重度 | 位置 | 证据 | 说明 |"
          : "| ID | Rule | Status | Severity | Location | Evidence | Explanation |",
        "|---|---|---|---|---|---|---|",
      );
      for (const finding of report.findings) {
        const evidence = finding.evidence
          .map((e) => `${e.kind}: ${e.value ?? "(unresolved)"}`)
          .join("; ");
        lines.push(
          `| ${[finding.id, finding.ruleId, finding.status, finding.severity, `${finding.location.path}:${finding.location.line}:${finding.location.column}`, evidence, finding.explanation].map(markdown).join(" | ")} |`,
        );
      }
    }
    lines.push("", zh ? "## 扫描限制" : "## Limitations", "");
    if (!report.coverage.limitations.length)
      lines.push(
        zh
          ? "无（这不代表项目已兼容）。"
          : "None reported. This does not establish compatibility.",
      );
    else {
      lines.push(zh ? "| 代码 | 路径 |" : "| Code | Path |", "|---|---|");
      for (const limitation of report.coverage.limitations)
        lines.push(
          `| ${markdown(limitation.code)} | ${markdown(limitation.path ?? (zh ? "(项目)" : "(project)"))} |`,
        );
    }
    return lines.join("\n");
  }
  if (format === "sarif") {
    const rules = [...new Set(report.findings.map((f) => f.ruleId))];
    return JSON.stringify(
      {
        $schema:
          "https://docs.oasis-open.org/sarif/sarif/v2.1.0/os/schemas/sarif-schema-2.1.0.json",
        version: "2.1.0",
        runs: [
          {
            tool: {
              driver: {
                name: "ArkCompat",
                version: report.scannerVersion,
                rules: rules.map((id) => ({
                  id,
                  shortDescription: {
                    text: "Inventory evidence; compatibility unknown",
                  },
                  defaultConfiguration: { level: "note" },
                })),
              },
            },
            columnKind: "utf16CodeUnits",
            properties: {
              schemaVersion: report.schemaVersion,
              target: report.target,
              snapshots: report.snapshots,
              coverage: report.coverage,
            },
            results: report.findings.map((finding) => ({
              ruleId: finding.ruleId,
              ruleIndex: rules.indexOf(finding.ruleId),
              kind: "informational",
              level: "note",
              message: { text: finding.explanation },
              partialFingerprints: { "arkcompat/v1": finding.id },
              locations: [
                {
                  physicalLocation: {
                    artifactLocation: {
                      uri: artifactUri(finding.location.path),
                    },
                    region: {
                      startLine: finding.location.line,
                      startColumn: finding.location.column,
                    },
                  },
                },
              ],
              properties: {
                canonicalFindingId: finding.id,
                status: finding.status,
                tier: finding.tier,
                target: finding.target,
                evidence: finding.evidence,
              },
            })),
          },
        ],
      },
      null,
      2,
    );
  }
  throw new Error("Unsupported report format");
}

/** Pure adapters for advisory assessment reports; no source, network or filesystem reads. */
export function formatAssessmentReport(
  report: AssessmentReport,
  format: AssessmentReportFormat = "json",
  lang: ReportLanguage = "en",
): string {
  if (format === "json") return JSON.stringify(report, null, 2);
  if (format === "markdown") {
    const zh = lang === "zh-CN";
    const rulesDesc =
      report.snapshots.rules === "none"
        ? zh
          ? "无"
          : "none"
        : `${report.snapshots.rules.id} (${report.snapshots.rules.sha256.slice(0, 12)})`;
    const knowledgeDesc =
      report.snapshots.knowledge === "none"
        ? zh
          ? "无"
          : "none"
        : `${report.snapshots.knowledge.id} (${report.snapshots.knowledge.sha256.slice(0, 12)}, asOf ${report.snapshots.knowledge.asOf})`;
    const runtimeDeps = report.dependencies.filter(
      (d) => d.section !== "devDependencies",
    );
    const devDeps = report.dependencies.filter(
      (d) => d.section === "devDependencies",
    );
    const countDeps = (items: AssessmentReport["dependencies"]) => ({
      total: items.length,
      ohpm: items.filter((d) => d.availability === "ohpm-release").length,
      gitcode: items.filter((d) => d.availability === "gitcode-port").length,
      pureJs: items.filter((d) => d.availability === "pure-js").length,
      missing: items.filter((d) => d.availability === "missing-port").length,
      unknown: items.filter((d) => d.availability === "unknown").length,
    });
    const rt = countDeps(runtimeDeps);
    const dv = countDeps(devDeps);
    const lines = zh
      ? [
          "# ArkCompat 兼容性评估报告",
          "",
          `目标环境：${markdown(report.target.os)} ${markdown(report.target.release)} / ${markdown(report.target.runtime)} / API ${report.target.apiLevel ?? "未指定"}`,
          `扫描器：${markdown(report.scannerVersion)}；Schema：${markdown(report.schemaVersion)}；规则快照：${markdown(rulesDesc)}；知识快照：${markdown(knowledgeDesc)}`,
          "",
          "## 评估概览",
          "",
          "| 范围 | 总计 | ohpm-release | gitcode-port | pure-js | missing-port | unknown |",
          "|---|---:|---:|---:|---:|---:|---:|",
          `| 运行时依赖 (deps/peer/optional) | ${rt.total} | ${rt.ohpm} | ${rt.gitcode} | ${rt.pureJs} | ${rt.missing} | ${rt.unknown} |`,
          `| 开发工具依赖 (devDependencies) | ${dv.total} | ${dv.ohpm} | ${dv.gitcode} | ${dv.pureJs} | ${dv.missing} | ${dv.unknown} |`,
          "",
          `API 调用统计：共 ${report.summary.apis.total} 处（incompatible 不兼容 ${report.summary.apis.incompatible}，conditional 条件兼容 ${report.summary.apis.conditional}，potential-risk 潜在风险 ${report.summary.apis.potentialRisk}，unknown 未知 ${report.summary.apis.unknown}）。`,
          "",
          "## 依赖兼容性评估",
          "",
        ]
      : [
          "# ArkCompat assessment report",
          "",
          `Target: ${markdown(report.target.os)} ${markdown(report.target.release)} / ${markdown(report.target.runtime)} / API ${report.target.apiLevel ?? "unspecified"}`,
          `Scanner: ${markdown(report.scannerVersion)}; schema: ${markdown(report.schemaVersion)}; rules: ${markdown(rulesDesc)}; knowledge: ${markdown(knowledgeDesc)}`,
          "",
          "## Summary",
          "",
          "| Scope | Total | ohpm-release | gitcode-port | pure-js | missing-port | unknown |",
          "|---|---:|---:|---:|---:|---:|---:|",
          `| Runtime (deps/peer/optional) | ${rt.total} | ${rt.ohpm} | ${rt.gitcode} | ${rt.pureJs} | ${rt.missing} | ${rt.unknown} |`,
          `| Tooling (devDependencies) | ${dv.total} | ${dv.ohpm} | ${dv.gitcode} | ${dv.pureJs} | ${dv.missing} | ${dv.unknown} |`,
          "",
          `API calls: ${report.summary.apis.total} total (${report.summary.apis.incompatible} incompatible, ${report.summary.apis.conditional} conditional, ${report.summary.apis.potentialRisk} potential-risk, ${report.summary.apis.unknown} unknown).`,
          "",
          "## Dependency assessments",
          "",
        ];
    if (!report.dependencies.length) {
      lines.push(zh ? "未发现声明的依赖。" : "No declared dependencies found.");
    } else {
      lines.push(
        zh
          ? "| 模块 | 包名 | 版本 | 可用性 | 分类 | 替代包 | 限制说明 | 位置 | 建议操作 |"
          : "| Module | Package | Version | Availability | Classification | Substitute | Limitations | Location | Recommended action |",
        "|---|---|---|---|---|---|---|---|---|",
      );
      for (const dep of report.dependencies) {
        const sub = dep.replacement
          ? `${dep.replacement.registry}:${dep.replacement.name} (${dep.replacement.versionRange}, ${dep.replacement.relation})`
          : "-";
        const excludedRecords = dep.excludedRecordReasons.map(
          (r) => `${r.id}: ${r.reasons.join("/")}`,
        );
        const limits = dep.replacement
          ? [
              ...(dep.replacement.excludedFeatures.length
                ? [dep.replacement.excludedFeatures.join(", ")]
                : []),
              ...excludedRecords,
            ].join("; ") || (zh ? "无" : "none")
          : excludedRecords.join("; ") || "-";
        const loc = dep.location
          ? `${dep.location.path}:${dep.location.line}:${dep.location.column}`
          : "-";
        lines.push(
          `| ${[dep.modulePath, dep.name, dep.resolvedVersion ?? dep.specifier, dep.availability, dep.classification, sub, limits, loc, dep.recommendedAction].map(markdown).join(" | ")} |`,
        );
      }
    }
    lines.push("", zh ? "## API 调用评估" : "## API assessments", "");
    if (!report.apiAssessments.length) {
      lines.push(zh ? "未观测到 API 调用。" : "No API usages observed.");
    } else {
      lines.push(
        zh
          ? "| 位置 | 模块 | 调用路径 | 状态 | 严重度 | 规则 / 原因 | 判定理由 | 证据来源 | 建议操作 |"
          : "| Location | Module | Path | Status | Severity | Rule / Reason | Rationale | Source | Recommended action |",
        "|---|---|---|---|---|---|---|---|---|",
      );
      for (const api of report.apiAssessments) {
        const loc = `${api.location.path}:${api.location.line}:${api.location.column}`;
        const ruleOrReason = api.ruleId ?? api.reason ?? "-";
        const src = api.source
          ? `${api.source.revision} (${api.source.url})`
          : "-";
        lines.push(
          `| ${[loc, api.module, api.path.join("."), api.status, api.severity ?? "-", ruleOrReason, api.rationale ?? "-", src, api.recommendedAction].map(markdown).join(" | ")} |`,
        );
      }
    }
    lines.push("", zh ? "## 评估限制" : "## Limitations", "");
    if (!report.limitations.length) {
      lines.push(zh ? "无。" : "None reported.");
    } else {
      lines.push(zh ? "| 代码 | 路径 |" : "| Code | Path |", "|---|---|");
      for (const limitation of report.limitations) {
        lines.push(
          `| ${markdown(limitation.code)} | ${markdown(limitation.path ?? (zh ? "(项目)" : "(project)"))} |`,
        );
      }
    }
    return lines.join("\n");
  }
  throw new Error("Unsupported assessment report format");
}
