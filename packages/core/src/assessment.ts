import { createHash } from "node:crypto";
import type {
  ApiAssessment,
  AssessmentReport,
  DependencyAssessment,
  DependencyGraph,
  KnowledgeRecord,
  ScanReport,
  SourceLocation,
  TargetProfile,
} from "@arkcompat/contracts";
import { valid } from "semver";
import { effectiveDependencies } from "./declarations.js";
import { registryRangeStatus } from "./registry-range.js";
import { evaluateApiRules } from "./api-rules.js";
import { buildAdvisoryTriage } from "./heuristics.js";
import { matchesTsconfigAlias } from "./tsconfig-aliases.js";

export interface KnowledgeQueryOutcome {
  status: "unknown";
  snapshotId: string;
  contentHash: string;
  totalRecords: number;
  consideredRecords: number;
  matches: KnowledgeRecord[];
  excluded: { id: string; reasons: string[] }[];
  limitation: string;
}

export interface KnowledgeQueryProvider {
  query(request: {
    package: string;
    version: string;
    target: TargetProfile;
  }): KnowledgeQueryOutcome;
  snapshotInfo?(): { id: string; sha256: string };
  findById?(id: string): KnowledgeRecord | undefined;
}

export interface AssessReportOptions {
  rulesText?: string;
  knowledge?: KnowledgeQueryProvider;
  asOf?: string;
  tsconfigAliases?: readonly string[];
  /** Opt in to unreviewed structural advisory triage (graph taint, static manifest, namespace/section heuristics). */
  enableHeuristics?: boolean;
  /** Optional local project directory for offline node_modules manifest inspection when enableHeuristics is true. */
  projectDir?: string;
}

function exactVersion(value: string) {
  return /^\d/.test(value) && value.trim() === value && valid(value) !== null;
}

function resolveModulePackages(graph: DependencyGraph) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const edges = new Map(
    graph.edges
      .filter((edge) => edge.from === "")
      .map((edge) => [
        JSON.stringify([edge.section, edge.name, edge.specifier]),
        edge,
      ]),
  );
  return (dep: ScanReport["dependencies"][number]) => {
    const edge = edges.get(
      JSON.stringify([dep.section, dep.name, dep.specifier]),
    );
    const node = edge?.to ? nodes.get(edge.to) : undefined;
    if (!edge || edge.resolution === "missing") {
      return {
        version: exactVersion(dep.specifier) ? dep.specifier : null,
        source: dep.name,
      };
    }
    if (
      edge.resolution === "unsupported" &&
      dep.specifier.startsWith("workspace:")
    )
      return { version: null, source: null, workspace: true as const };
    if (edge.resolution !== "locked" || !node || node.link)
      return { version: null, source: null, workspace: false as const };
    const version = node.version;
    if (!version || !exactVersion(version))
      return { version: null, source: dep.name };
    // A lock node can be installed under an alias. Only trust a declaration
    // that agrees with the recorded package identity and version.
    const rangeStatus = registryRangeStatus(dep.specifier, version);
    const isDistTag = (value: string) =>
      rangeStatus === "unchecked" &&
      /^[a-zA-Z][a-zA-Z0-9._-]*$/.test(value) &&
      !/\.(?:tgz|tar|tar\.gz)$/i.test(value);
    const isCatalog =
      rangeStatus === "unchecked" &&
      (dep.specifier === "catalog:" ||
        /^catalog:[a-zA-Z0-9._-]+$/.test(dep.specifier));
    const aliasPrefix = `npm:${node.name}@`;
    const agrees = dep.specifier.startsWith("npm:")
      ? dep.specifier.startsWith(aliasPrefix) &&
        (rangeStatus === "satisfied" ||
          isDistTag(dep.specifier.slice(aliasPrefix.length)))
      : dep.name === node.name &&
        (rangeStatus === "satisfied" || isDistTag(dep.specifier) || isCatalog);
    return { version, source: agrees ? node.name : null };
  };
}

function findDependencyLocation(
  report: ScanReport,
  modulePath: string,
  dep: ScanReport["dependencies"][number],
): SourceLocation | null {
  const expectedFile =
    modulePath === "."
      ? ["package.json", "oh-package.json5"]
      : [`${modulePath}/package.json`, `${modulePath}/oh-package.json5`];
  for (const finding of report.findings) {
    if (finding.ruleId !== "inventory.dependency") continue;
    if (!expectedFile.includes(finding.location.path)) continue;
    if (finding.evidence[0]?.value !== dep.name) continue;
    const expectedFindingId = createHash("sha256")
      .update(
        JSON.stringify([
          "inventory.dependency",
          finding.location,
          JSON.stringify(dep),
        ]),
      )
      .digest("hex");
    if (finding.id === expectedFindingId) {
      return finding.location;
    }
  }
  return null;
}

function buildDependencyAssessment(
  modulePath: string,
  dep: ScanReport["dependencies"][number],
  resolvedVersion: string | null,
  source: string | null,
  exclusion:
    "ohpm-source" | "overridden-by-optional" | "workspace-protocol" | null,
  location: SourceLocation | null,
  target: TargetProfile,
  knowledge?: KnowledgeQueryProvider,
): {
  assessment: DependencyAssessment;
  snapshot?: { id: string; sha256: string };
} {
  if (!knowledge) {
    return {
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: [],
        location,
        recommendedAction:
          "Supply a validated knowledge snapshot and exact target profile to evaluate reviewed replacements or port availability.",
      },
    };
  }
  if (target.apiLevel === undefined) {
    return {
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: [
          { id: "(query-precondition)", reasons: ["missing-api-level"] },
        ],
        location,
        recommendedAction:
          "Provide an explicit integer --api-level (e.g. 20 for HarmonyOS 6.0.0) before querying reviewed package records.",
      },
    };
  }
  if (exclusion || source === null || resolvedVersion === null) {
    const reason =
      exclusion ??
      (source === null
        ? "package-identity-conflict"
        : "unresolved-exact-version");
    const recommendedAction = {
      "overridden-by-optional":
        "Use the matching optionalDependencies entry for this module.",
      "ohpm-source":
        "This dependency is declared in an OHPM manifest. Check its HarmonyOS package directly before considering npm substitutions.",
      "workspace-protocol":
        "Internal workspace dependency; assess the referenced workspace module directly instead of querying npm replacement records.",
      "package-identity-conflict":
        "Check the declared source, alias and lockfile resolution before using npm replacement records.",
      "unresolved-exact-version":
        "Generate or supply a supported lockfile so an exact resolved package version can be checked against reviewed records.",
    }[reason];
    return {
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: [
          { id: "(query-precondition)", reasons: [reason] },
        ],
        location,
        recommendedAction,
      },
    };
  }
  const outcome = knowledge.query({
    package: source,
    version: resolvedVersion,
    target,
  });
  const snapshot = { id: outcome.snapshotId, sha256: outcome.contentHash };
  if (outcome.matches.length !== 1) {
    const candidateHints = outcome.excluded
      .filter((item) => item.reasons.includes("not-reviewed"))
      .map((item) => knowledge.findById?.(item.id))
      .filter((rec): rec is NonNullable<typeof rec> =>
        Boolean(rec && rec.target !== null),
      );
    const recommendedAction = candidateHints.length
      ? `Candidate replacement available: ${candidateHints
          .map(
            (rec) =>
              `${rec.target!.name} (${rec.target!.versionRange}, ${rec.target!.registry}) [${rec.id}]`,
          )
          .join(
            "; ",
          )}. Verify API parity and runtime behavior in target environment before adopting.`
      : outcome.excluded.length
        ? "No active reviewed record matched this version and target profile; inspect excluded reasons before adopting any candidate."
        : "No verified record exists for this package; do not infer a missing port solely from OHPM name absence.";
    return {
      snapshot,
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: outcome.excluded,
        location,
        recommendedAction,
      },
    };
  }
  const record = outcome.matches[0]!;
  if (record.review.state !== "reviewed") {
    return {
      snapshot,
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: "unknown",
        classification: "unknown",
        replacement: null,
        excludedRecordReasons: [{ id: record.id, reasons: ["not-reviewed"] }],
        location,
        recommendedAction:
          "Candidate record has not passed independent review; keep unpromoted until reviewed.",
      },
    };
  }
  if (
    (record.availability === "ohpm-release" ||
      record.availability === "gitcode-port") &&
    record.target !== null &&
    (record.relation === "full" || record.relation === "partial")
  ) {
    const partialNote =
      record.relation === "partial"
        ? ` Partial equivalence only; excluded features: ${record.features.excluded.join(", ")}.`
        : "";
    return {
      snapshot,
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: record.availability,
        classification: "recommended-substitute",
        replacement: {
          mappingId: record.id,
          registry: record.target.registry,
          name: record.target.name,
          versionRange: record.target.versionRange,
          relation: record.relation,
          includedFeatures: [...record.features.included],
          excludedFeatures: [...record.features.excluded],
          reviewer: record.review.reviewer,
          reviewedAt: record.review.reviewedAt,
          provenanceUrls: record.provenance.map((p) => p.url),
        },
        excludedRecordReasons: outcome.excluded,
        location,
        recommendedAction: `Evaluate reviewed ${record.target.registry} substitute ${record.target.name} (${record.target.versionRange}) for ${target.os} ${target.release} (${target.runtime}, API ${target.apiLevel}).${partialNote}`,
      },
    };
  }
  if (record.availability === "pure-js") {
    return {
      snapshot,
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: "pure-js",
        classification: "pure-js-usable",
        replacement: null,
        excludedRecordReasons: outcome.excluded,
        location,
        recommendedAction: `Reviewed as pure-JS usable (${record.relation}) on ${target.runtime}; verify excluded features (${record.features.excluded.join(", ") || "none"}) against application usage.`,
      },
    };
  }
  if (record.availability === "missing-port") {
    return {
      snapshot,
      assessment: {
        modulePath,
        name: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        resolvedVersion,
        availability: "missing-port",
        classification: "missing-port",
        replacement: null,
        excludedRecordReasons: outcome.excluded,
        location,
        recommendedAction:
          "Reviewed missing HarmonyOS port; no verified OHPM or GitCode substitute is available. Plan native adaptation or alternative architecture.",
      },
    };
  }
  return {
    snapshot,
    assessment: {
      modulePath,
      name: dep.name,
      section: dep.section,
      specifier: dep.specifier,
      resolvedVersion,
      availability: "unknown",
      classification: "unknown",
      replacement: null,
      excludedRecordReasons: [
        ...outcome.excluded,
        {
          id: record.id,
          reasons: [
            `unsupported-availability-or-relation:${record.availability}/${record.relation}`,
          ],
        },
      ],
      location,
      recommendedAction:
        "Compatibility remains unknown in the reviewed knowledge record.",
    },
  };
}

/** Pure advisory projection combining scan inventory, API rules, and reviewed knowledge. */
export function assessReport(
  report: ScanReport,
  options: AssessReportOptions = {},
): AssessmentReport {
  if (options.knowledge && !options.asOf) {
    throw new Error(
      "Knowledge assessment requires an explicit UTC asOf timestamp.",
    );
  }
  const dependencies: DependencyAssessment[] = [];
  const initialKnowledgeInfo = options.knowledge?.snapshotInfo?.();
  let knowledgeSnapshot: { id: string; sha256: string; asOf: string } | "none" =
    initialKnowledgeInfo
      ? { ...initialKnowledgeInfo, asOf: options.asOf! }
      : "none";

  const moduleScopes = [
    {
      modulePath: ".",
      declarations: report.dependencies,
      graph: report.dependencyGraph,
      ohpm:
        report.dependencyGraph.source === "oh-package-lock.json5" ||
        report.findings.some(
          (f) =>
            f.ruleId === "inventory.dependency" &&
            f.location.path === "oh-package.json5",
        ),
    },
    ...(report.modules ?? []).map((mod) => ({
      modulePath: mod.path,
      declarations: mod.dependencies,
      graph: mod.dependencyGraph,
      ohpm: mod.kind === "ohpm",
    })),
  ];
  for (const scope of moduleScopes) {
    const resolvePackage = resolveModulePackages(scope.graph);
    const effective = new Set(effectiveDependencies(scope.declarations));
    for (const dep of scope.declarations) {
      const overridden = !scope.ohpm && !effective.has(dep);
      const resolved = overridden
        ? { version: null, source: null, workspace: false as const }
        : resolvePackage(dep);
      const location = findDependencyLocation(report, scope.modulePath, dep);
      const { assessment, snapshot } = buildDependencyAssessment(
        scope.modulePath,
        dep,
        resolved.version,
        resolved.source,
        scope.ohpm
          ? "ohpm-source"
          : overridden
            ? "overridden-by-optional"
            : "workspace" in resolved && resolved.workspace
              ? "workspace-protocol"
              : null,
        location,
        report.target,
        options.knowledge,
      );
      if (snapshot && knowledgeSnapshot === "none") {
        knowledgeSnapshot = { ...snapshot, asOf: options.asOf! };
      }
      dependencies.push(assessment);
    }
  }

  const localInternalModules = new Set<string>();
  for (const scope of moduleScopes) {
    for (const dep of scope.declarations) {
      if (
        dep.specifier === "[local-reference]" ||
        dep.specifier.startsWith("file:") ||
        dep.specifier.startsWith("workspace:") ||
        dep.specifier.startsWith("link:")
      ) {
        localInternalModules.add(dep.name);
      }
    }
  }
  const tsconfigAliases = options.tsconfigAliases ?? [];
  const isLocalInternalModule = (moduleName: string) => {
    if (localInternalModules.has(moduleName)) return true;
    for (const name of localInternalModules) {
      if (moduleName.startsWith(`${name}/`)) return true;
    }
    return matchesTsconfigAlias(moduleName, tsconfigAliases);
  };

  let rulesSnapshot: { id: string; sha256: string } | "none" = "none";
  let apiAssessments: ApiAssessment[];
  if (options.rulesText !== undefined) {
    const evaluated = evaluateApiRules(report, options.rulesText);
    rulesSnapshot = evaluated.snapshot;
    apiAssessments = evaluated.results.map((item) => {
      if (item.status === "unknown") {
        const localModule =
          item.reason === "no-exact-rule" &&
          isLocalInternalModule(item.usage.module);
        return {
          location: item.usage.location,
          module: item.usage.module,
          path: item.usage.path,
          kind: item.usage.kind,
          optional: item.usage.optional,
          status: "unknown",
          reason: localModule ? "local-internal-module" : item.reason,
          recommendedAction: localModule
            ? "Local file/workspace module declared inside this project; review its source files directly instead of querying external npm rules."
            : item.reason === "missing-api-level"
              ? "Supply an explicit --api-level to evaluate target-aware API rules."
              : item.reason === "ambiguous-rule"
                ? "Multiple equal-priority rules matched this call; inspect rule definitions before modifying code."
                : "No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation.",
        };
      }
      if ("rationale" in item) {
        return {
          location: item.usage.location,
          module: item.usage.module,
          path: item.usage.path,
          kind: item.usage.kind,
          optional: item.usage.optional,
          status: item.status,
          ruleId: item.ruleId,
          severity: item.severity,
          rationale: item.rationale,
          recommendedAction: item.recommendedAction,
          source: item.source,
        };
      }
      return {
        location: item.usage.location,
        module: item.usage.module,
        path: item.usage.path,
        kind: item.usage.kind,
        optional: item.usage.optional,
        status: item.status,
        ruleId: item.ruleId,
        recommendedAction:
          "Verify this static potential-risk call site against target HarmonyOS SDK documentation.",
        source: item.source,
      };
    });
  } else {
    apiAssessments = report.apiUsages.map((usage) => ({
      location: usage.location,
      module: usage.module,
      path: usage.path,
      kind: usage.kind,
      optional: usage.optional,
      status: "unknown",
      reason: "no-rules-snapshot",
      recommendedAction:
        "Supply an explicit --rules snapshot to evaluate observed API calls against HarmonyOS target rules.",
    }));
  }

  const advisoryTriage = options.enableHeuristics
    ? buildAdvisoryTriage({
        report,
        dependencies,
        apiAssessments,
        ...(options.projectDir === undefined
          ? {}
          : { projectDir: options.projectDir }),
      })
    : undefined;

  return {
    schemaVersion: "0.1.0",
    scannerVersion: report.scannerVersion,
    target: report.target,
    snapshots: {
      rules: rulesSnapshot,
      knowledge: knowledgeSnapshot,
    },
    dependencies,
    apiAssessments,
    summary: {
      dependencies: {
        total: dependencies.length,
        ohpmRelease: dependencies.filter(
          (d) => d.availability === "ohpm-release",
        ).length,
        gitcodePort: dependencies.filter(
          (d) => d.availability === "gitcode-port",
        ).length,
        pureJs: dependencies.filter((d) => d.availability === "pure-js").length,
        missingPort: dependencies.filter(
          (d) => d.availability === "missing-port",
        ).length,
        unknown: dependencies.filter((d) => d.availability === "unknown")
          .length,
        recommendedSubstitutes: dependencies.filter(
          (d) => d.classification === "recommended-substitute",
        ).length,
      },
      apis: {
        total: apiAssessments.length,
        incompatible: apiAssessments.filter((a) => a.status === "incompatible")
          .length,
        conditional: apiAssessments.filter((a) => a.status === "conditional")
          .length,
        potentialRisk: apiAssessments.filter(
          (a) => a.status === "potential-risk",
        ).length,
        unknown: apiAssessments.filter((a) => a.status === "unknown").length,
      },
    },
    limitations: report.coverage.limitations,
    ...(advisoryTriage ? { advisoryTriage } : {}),
  };
}
