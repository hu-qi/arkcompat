import type {
  AdvisoryTriage,
  AssessmentReport,
  DependencyHeuristicTriage,
  ScanReport,
} from "@arkcompat/contracts";

export type ReportFormat = "json" | "markdown" | "sarif";
export type AssessmentReportFormat = "json" | "markdown" | "sarif";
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
function heuristicRuntimeCategory(
  name: string,
): "rn-expo" | "web-ui" | "node-server" | "i18n-ui" | "other" {
  if (
    /^(react-native|@react-native|expo|@expo|@react-navigation|@shopify\/react-native|@gorhom\/|@sentry\/react-native)/.test(
      name,
    )
  ) {
    return "rn-expo";
  }
  if (
    /^(vue|@vue|pinia|element-plus|@element-plus|naive-ui|@vitejs|unocss|@unocss|@soybeanjs|nprogress|echarts|chart\.js|@tanstack\/)/.test(
      name,
    )
  ) {
    return "web-ui";
  }
  if (
    /^(ws|better-auth|@better-auth\/|nodemailer|multer|passport|knex|typeorm|prisma|sequelize|pg|mysql2?|redis|ioredis|mongodb|mongoose|chokidar|execa|node-cron|pm2|helmet|cors|compression|morgan|cookie-parser|express-|fastify|koa|hono|socket\.io|dotenv|winston|pino|bunyan|prom-client)/.test(
      name,
    )
  ) {
    return "node-server";
  }
  if (
    /^(@formatjs\/|intl-|i18next|vue-i18n|react-intl|@codemirror\/|@tiptap\/|@radix-ui\/|lucide-|@heroicons\/|prismjs|highlight\.js|markdown-it|marked)/.test(
      name,
    )
  ) {
    return "i18n-ui";
  }
  return "other";
}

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
    const localApiCalls = report.apiAssessments.filter(
      (a) => a.status === "unknown" && a.reason === "local-internal-module",
    ).length;
    const externalUnknownApiCalls = report.summary.apis.unknown - localApiCalls;

    // Prioritized migration plan buckets (runtime deps only, excluding workspace/ohpm-source)
    const isInternalDep = (d: AssessmentReport["dependencies"][number]) =>
      d.specifier === "[local-reference]" ||
      d.specifier.startsWith("workspace:") ||
      d.specifier.startsWith("file:") ||
      d.specifier.startsWith("link:") ||
      d.excludedRecordReasons.some(
        (r) =>
          r.reasons.includes("ohpm-source") ||
          r.reasons.includes("workspace-protocol"),
      );
    const actionableRuntimeDeps = runtimeDeps.filter((d) => !isInternalDep(d));
    const p0Missing = actionableRuntimeDeps.filter(
      (d) => d.classification === "missing-port",
    );
    const p1Subs = actionableRuntimeDeps.filter(
      (d) => d.classification === "recommended-substitute" && d.replacement,
    );
    const p3PureJsVerified = actionableRuntimeDeps.filter(
      (d) => d.classification === "pure-js-usable",
    );
    const unreviewedRuntime = actionableRuntimeDeps.filter(
      (d) => d.classification === "unknown",
    );
    const triage = report.advisoryTriage;
    const depTriageByKey = new Map<string, DependencyHeuristicTriage>();
    if (triage) {
      for (const item of triage.dependencies) {
        depTriageByKey.set(
          `${item.modulePath}\0${item.section}\0${item.name}`,
          item,
        );
      }
    }
    const triageOf = (d: AssessmentReport["dependencies"][number]) =>
      depTriageByKey.get(`${d.modulePath}\0${d.section}\0${d.name}`);
    const p2RnExpo = triage
      ? unreviewedRuntime.filter((d) =>
          ["rn-expo-bridge", "cross-platform-miniapp"].includes(
            triageOf(d)?.category ?? "",
          ),
        )
      : unreviewedRuntime.filter(
          (d) => heuristicRuntimeCategory(d.name) === "rn-expo",
        );
    const p2WebUi = triage
      ? unreviewedRuntime.filter((d) =>
          ["web-ui-framework", "browser-dom", "browser-extension"].includes(
            triageOf(d)?.category ?? "",
          ),
        )
      : unreviewedRuntime.filter(
          (d) => heuristicRuntimeCategory(d.name) === "web-ui",
        );
    const p2NodeServer = triage
      ? unreviewedRuntime.filter((d) =>
          [
            "native-addon",
            "node-builtin",
            "bun-deno-builtin",
            "desktop-electron",
            "node-server",
          ].includes(triageOf(d)?.category ?? ""),
        )
      : unreviewedRuntime.filter(
          (d) => heuristicRuntimeCategory(d.name) === "node-server",
        );
    const p2DevTooling = triage
      ? unreviewedRuntime.filter((d) => triageOf(d)?.category === "dev-tooling")
      : [];
    const p3I18nUi = triage
      ? unreviewedRuntime.filter((d) =>
          [
            "i18n-library",
            "ui-heavy-widget",
            "pure-js-candidate",
            "harmonyos-sdk",
            "harmonyos-legacy-system",
          ].includes(triageOf(d)?.category ?? ""),
        )
      : unreviewedRuntime.filter(
          (d) => heuristicRuntimeCategory(d.name) === "i18n-ui",
        );
    const p4LongTail = triage
      ? unreviewedRuntime.filter((d) => !triageOf(d))
      : unreviewedRuntime.filter(
          (d) => heuristicRuntimeCategory(d.name) === "other",
        );
    const formatAdvisoryBlock = (
      advisory: AdvisoryTriage,
      isZh: boolean,
    ): string[] => {
      const s = advisory.summary;
      const tierDesc = s.byTier.length
        ? s.byTier
            .map((t) => `${markdown(t.key)}: ${t.count}`)
            .join(isZh ? "、" : ", ")
        : isZh
          ? "无"
          : "none";
      const catDesc = s.byCategory.length
        ? s.byCategory
            .slice(0, 8)
            .map((c) => `${markdown(c.key)}: ${c.count}`)
            .join(isZh ? "、" : ", ")
        : isZh
          ? "无"
          : "none";
      const taintItems = advisory.dependencies
        .filter((d) => d.tier === "graph-taint" && d.via?.length)
        .slice(0, 6);
      const manifestItems = advisory.dependencies
        .filter((d) => d.tier === "manifest-static")
        .slice(0, 6);
      const devToolLine = p2DevTooling.length
        ? [
            isZh
              ? `- **P2 · 开发/构建工具误入或混在运行时依赖（建议从发布 HAP 排除，未人工复核启发式，${p2DevTooling.length}）**：${fmtNames(p2DevTooling)}`
              : `- **P2 · Dev/build tooling in runtime deps (exclude from release HAP; unreviewed heuristic, ${p2DevTooling.length})**: ${fmtNames(p2DevTooling)}`,
          ]
        : [];
      return [
        ...devToolLine,
        isZh
          ? `- **结构化分流（未人工复核启发式，不计入已验证覆盖率）**：运行时 unknown 依赖 ${s.totalUnknownRuntimeDeps} 个中已分流 ${s.triagedRuntimeDeps} 个（残余未分类 ${s.unclassifiedRuntimeDeps} 个）；外部 unknown API 调用 ${s.totalUnknownExternalApiCalls} 处中已分流 ${s.triagedExternalApiCalls} 处（残余未分类 ${s.unclassifiedExternalApiCalls} 处）。`
          : `- **Advisory structural triage (unreviewed heuristic, NOT counted as verified)**: runtime unknown deps triaged ${s.triagedRuntimeDeps}/${s.totalUnknownRuntimeDeps} (${s.unclassifiedRuntimeDeps} unclassified residual); external unknown API calls triaged ${s.triagedExternalApiCalls}/${s.totalUnknownExternalApiCalls} (${s.unclassifiedExternalApiCalls} unclassified residual).`,
        isZh
          ? `  - 证据层级（按 API 调用数）：${tierDesc}；主要类别：${catDesc}。`
          : `  - Evidence tiers (by API calls): ${tierDesc}; top categories: ${catDesc}.`,
        ...(taintItems.length
          ? [
              isZh
                ? `  - 传递依赖污染链示例（graph-taint，Top ${taintItems.length}）：${taintItems.map((d) => `${markdown(d.name)} [${markdown(d.category)}: ${markdown(d.via!.join(" → "))}]`).join("；")}`
                : `  - Sample transitive taint chains (graph-taint, top ${taintItems.length}): ${taintItems.map((d) => `${markdown(d.name)} [${markdown(d.category)}: ${markdown(d.via!.join(" → "))}]`).join("; ")}`,
            ]
          : []),
        ...(manifestItems.length
          ? [
              isZh
                ? `  - 本地清单静态信号示例（manifest-static，Top ${manifestItems.length}）：${manifestItems.map((d) => `${markdown(d.name)} [${markdown(d.category)}]`).join("、")}`
                : `  - Sample offline manifest signals (manifest-static, top ${manifestItems.length}): ${manifestItems.map((d) => `${markdown(d.name)} [${markdown(d.category)}]`).join(", ")}`,
            ]
          : []),
      ];
    };

    const incompatibleByMod = new Map<string, number>();
    for (const api of report.apiAssessments) {
      if (api.status !== "incompatible") continue;
      incompatibleByMod.set(
        api.module,
        (incompatibleByMod.get(api.module) ?? 0) + 1,
      );
    }
    const topIncompatibleMods = [...incompatibleByMod.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10);

    const fmtNames = (
      items: AssessmentReport["dependencies"],
      limit = 12,
    ): string => {
      if (!items.length) return zh ? "无" : "none";
      const shown = items
        .slice(0, limit)
        .map((d) => markdown(d.name))
        .join(zh ? "、" : ", ");
      const more = items.length - limit;
      return more > 0
        ? `${shown}${zh ? ` 等共 ${items.length} 个` : ` (+${more} more, ${items.length} total)`}`
        : shown;
    };

    const fmtP1 = (items: AssessmentReport["dependencies"]): string => {
      if (!items.length) return zh ? "无" : "none";
      return items
        .map((d) => {
          const exc = d.replacement!.excludedFeatures;
          const note = exc.length
            ? ` [${zh ? "注意" : "caveats"}: ${exc.map(markdown).join(", ")}]`
            : "";
          return `${markdown(d.name)} → ${markdown(d.replacement!.name)} (${markdown(d.replacement!.versionRange)})${note}`;
        })
        .join(zh ? "、" : ", ");
    };

    const fmtPureJs = (
      items: AssessmentReport["dependencies"],
      limit = 12,
    ): string => {
      if (!items.length) return zh ? "无" : "none";
      const shown = items
        .slice(0, limit)
        .map((d) => {
          const match = /verify excluded features \(([^)]+)\)/.exec(
            d.recommendedAction,
          );
          const exc = match?.[1]?.trim();
          const note =
            exc && exc !== "none"
              ? ` [${zh ? "注意" : "caveats"}: ${markdown(exc)}]`
              : "";
          return `${markdown(d.name)}${note}`;
        })
        .join(zh ? "、" : ", ");
      const more = items.length - limit;
      return more > 0
        ? `${shown}${zh ? ` 等共 ${items.length} 个` : ` (+${more} more, ${items.length} total)`}`
        : shown;
    };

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
          `API 调用统计：共 ${report.summary.apis.total} 处（incompatible 不兼容 ${report.summary.apis.incompatible}，conditional 条件兼容 ${report.summary.apis.conditional}，potential-risk 潜在风险 ${report.summary.apis.potentialRisk}，外部 unknown 未知 ${externalUnknownApiCalls}，工程内部模块 local-internal-module ${localApiCalls}）。`,
          "",
          "## 迁移行动清单（按优先级排序）",
          "",
          `- **P0 · 阻塞项（已确认缺失移植）**：${fmtNames(p0Missing)}`,
          ...(topIncompatibleMods.length
            ? [
                `- **P0 · 高频不兼容 API 模块（Top 10）**：${topIncompatibleMods.map(([m, c]) => `${markdown(m)} (${c})`).join("、")}`,
              ]
            : []),
          `- **P1 · 已核验可直接替换的 OHPM 替代包（${p1Subs.length}）**：${fmtP1(p1Subs)}`,
          `- **P2 · 需架构决策（未人工复核启发式，非已验证结论）**：RN/Expo 桥接 (${p2RnExpo.length})：${fmtNames(p2RnExpo)}；Web UI 框架 (${p2WebUi.length})：${fmtNames(p2WebUi)}；Node 服务端/网络/DB (${p2NodeServer.length})：${fmtNames(p2NodeServer)}`,
          `- **P3 · 纯 JS 可用/待验证**：已核验 (${p3PureJsVerified.length})：${fmtPureJs(p3PureJsVerified)}；未复核 i18n/UI 插件线索 (${p3I18nUi.length})：${fmtNames(p3I18nUi)}`,
          `- **P4 · 长尾待人工确认（${p4LongTail.length}）**：${fmtNames(p4LongTail)}`,
          ...(triage ? formatAdvisoryBlock(triage, true) : []),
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
          `API calls: ${report.summary.apis.total} total (${report.summary.apis.incompatible} incompatible, ${report.summary.apis.conditional} conditional, ${report.summary.apis.potentialRisk} potential-risk, ${externalUnknownApiCalls} external unknown, ${localApiCalls} local-internal-module).`,
          "",
          "## Prioritized migration plan",
          "",
          `- **P0 · Blockers (confirmed missing-port)**: ${fmtNames(p0Missing)}`,
          ...(topIncompatibleMods.length
            ? [
                `- **P0 · Top incompatible API modules**: ${topIncompatibleMods.map(([m, c]) => `${markdown(m)} (${c})`).join(", ")}`,
              ]
            : []),
          `- **P1 · Verified OHPM substitutes (${p1Subs.length})**: ${fmtP1(p1Subs)}`,
          `- **P2 · Architecture decisions (unreviewed heuristic, not verified)**: RN/Expo bridge (${p2RnExpo.length}): ${fmtNames(p2RnExpo)}; Web UI (${p2WebUi.length}): ${fmtNames(p2WebUi)}; Node server/network/DB (${p2NodeServer.length}): ${fmtNames(p2NodeServer)}`,
          `- **P3 · Pure-JS candidates**: verified (${p3PureJsVerified.length}): ${fmtPureJs(p3PureJsVerified)}; unreviewed i18n/UI leads (${p3I18nUi.length}): ${fmtNames(p3I18nUi)}`,
          `- **P4 · Long-tail unknown (${p4LongTail.length})**: ${fmtNames(p4LongTail)}`,
          ...(triage ? formatAdvisoryBlock(triage, false) : []),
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
  if (format === "sarif") {
    const findings = report.apiAssessments.filter(
      (api) => api.status !== "unknown",
    );
    const ruleMap = new Map<string, { id: string; desc: string }>();
    for (const api of findings) {
      const id = api.ruleId ?? `arkcompat.${api.status}.${api.module}`;
      if (!ruleMap.has(id)) {
        ruleMap.set(id, {
          id,
          desc: api.rationale ?? `${api.status}: ${api.module}`,
        });
      }
    }
    const rules = [...ruleMap.values()];
    const ruleIndexById = new Map(rules.map((r, i) => [r.id, i]));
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
                rules: rules.map((r) => ({
                  id: r.id,
                  shortDescription: { text: r.desc },
                })),
              },
            },
            columnKind: "utf16CodeUnits",
            properties: {
              schemaVersion: report.schemaVersion,
              target: report.target,
              snapshots: report.snapshots,
              summary: report.summary,
              ...(report.advisoryTriage
                ? { advisoryTriageSummary: report.advisoryTriage.summary }
                : {}),
            },
            results: findings.map((api) => {
              const id = api.ruleId ?? `arkcompat.${api.status}.${api.module}`;
              return {
                ruleId: id,
                ruleIndex: ruleIndexById.get(id)!,
                level:
                  api.status === "incompatible"
                    ? "error"
                    : api.status === "conditional"
                      ? "warning"
                      : "note",
                message: {
                  text: `${api.status}: ${api.module} (${api.path.join(".")}) — ${api.recommendedAction}`,
                },
                locations: [
                  {
                    physicalLocation: {
                      artifactLocation: { uri: artifactUri(api.location.path) },
                      region: {
                        startLine: api.location.line,
                        startColumn: api.location.column,
                      },
                    },
                  },
                ],
                properties: {
                  status: api.status,
                  severity: api.severity ?? null,
                  module: api.module,
                  path: api.path,
                  source: api.source ?? null,
                },
              };
            }),
          },
        ],
      },
      null,
      2,
    );
  }
  throw new Error("Unsupported assessment report format");
}
