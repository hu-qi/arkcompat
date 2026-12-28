import { existsSync, readFileSync } from "node:fs";
import { lstat, realpath, stat } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import {
  assessReport,
  buildAssessmentSummary,
  buildScanSummary,
  collectTsconfigAliasPatterns,
  formatAssessmentReport,
  isValidOhpmQuery,
  isValidPackageName,
  lookupCatalogPackage,
  lookupCatalogScan,
  lookupOhpmRegistryPackage,
  lookupOhpmRegistryScan,
  matchUnknownDependenciesInOhpmRegistry,
  normalizeExcludes,
  parseOhpmRegistryIndex,
} from "@arkcompat/core";
import type {
  AssessmentSummary,
  CatalogIndex,
  OhpmRegistryIndex,
  ScanSummary,
} from "@arkcompat/core";
import type {
  AssessmentReport,
  ScanReport,
  TargetProfile,
} from "@arkcompat/contracts";
import { loadKnowledgeStore } from "@arkcompat/knowledge";
import type { KnowledgeStore } from "@arkcompat/knowledge";

function resolveBundledDataPath(relPath: string): string | undefined {
  for (const prefix of ["../data/", "../../data/", "../../../data/"]) {
    const candidate = fileURLToPath(
      new URL(`${prefix}${relPath}`, import.meta.url),
    );
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

const pathError =
  "Project must be a relative directory within the configured workspace.";
interface Limits {
  timeoutMs?: number;
  maxReportBytes?: number;
}

/** Local operator grants access, never a model-supplied tool argument. */
export class WorkspaceScanner {
  private busy = false;
  private report: ScanReport | undefined;
  private lastAssessment: AssessmentReport | undefined;
  private cachedRulesText: string | undefined;
  private cachedBundledKnowledge:
    { store: KnowledgeStore; path: string; asOf: string } | undefined;
  private cachedCatalog: CatalogIndex | undefined;
  private cachedOhpmRegistry: OhpmRegistryIndex | undefined;
  private constructor(
    private root: string,
    private granted: boolean,
    private limits: Limits,
  ) {}

  static async create(root: string, granted: boolean, limits: Limits = {}) {
    try {
      const resolved = await realpath(root);
      if (!(await stat(resolved)).isDirectory()) throw new Error();
      return new WorkspaceScanner(resolved, granted, limits);
    } catch {
      throw new Error("Configured workspace is unavailable.");
    }
  }

  private async projectPath(project: string) {
    if (
      project !== "." &&
      (!project ||
        isAbsolute(project) ||
        /[\\:\u0000-\u001f\u007f]/.test(project) ||
        project
          .split("/")
          .some((part) => !part || part === "." || part === ".."))
    )
      throw new Error(pathError);
    try {
      let path = this.root;
      for (const part of project === "." ? [] : project.split("/")) {
        path = join(path, part);
        if ((await lstat(path)).isSymbolicLink()) throw new Error();
      }
      const resolved = await realpath(path);
      const rel = relative(this.root, resolved);
      if (
        isAbsolute(rel) ||
        rel === ".." ||
        rel.startsWith(`..${sep}`) ||
        !(await stat(resolved)).isDirectory()
      )
        throw new Error();
      return resolved;
    } catch {
      throw new Error(pathError);
    }
  }

  async scan(
    project: string,
    target: TargetProfile,
    signal?: AbortSignal,
    exclude?: string[],
  ): Promise<ScanReport> {
    if (this.busy) throw new Error("A scan is already running.");
    this.busy = true;
    this.report = undefined;
    this.lastAssessment = undefined;
    try {
      if (!this.granted)
        throw new Error(
          "Report access is disabled; the operator must enable --allow-report-access.",
        );
      if (exclude?.length) normalizeExcludes(exclude);
      const path = await this.projectPath(project);
      if (signal?.aborted) throw new Error("Scan cancelled.");
      const report = await new Promise<ScanReport>((resolve, reject) => {
        const worker = new Worker(
          new URL("../dist/worker.js", import.meta.url),
          {
            workerData: {
              path,
              target,
              exclude,
              maxReportBytes: this.limits.maxReportBytes ?? 8 * 1024 * 1024,
            },
            resourceLimits: {
              maxOldGenerationSizeMb: 256,
              maxYoungGenerationSizeMb: 32,
            },
            stdout: true,
            stderr: true,
          },
        );
        let settled = false;
        const finish = (error?: string, result?: ScanReport) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          signal?.removeEventListener("abort", cancel);
          // Keep busy until termination: no overlapping worker on timeout/cancel.
          void worker.terminate().then(
            () => {
              if (error) reject(new Error(error));
              else resolve(result!);
            },
            () => reject(new Error("Scan worker termination failed.")),
          );
        };
        const cancel = () => finish("Scan cancelled.");
        const timer = setTimeout(
          () => finish("Scan time limit exceeded."),
          this.limits.timeoutMs ?? 30000,
        );
        signal?.addEventListener("abort", cancel, { once: true });
        worker.once(
          "message",
          (message: { report?: ScanReport; error?: string }) =>
            finish(message.error, message.report),
        );
        worker.once("error", () =>
          finish("Scan worker failed; input may exceed resource limits."),
        );
        worker.once("exit", () =>
          finish("Scan worker stopped without a report."),
        );
        // The core never logs. Discard unexpected worker output so no source/error
        // payload can contaminate the protocol channel or operator logs.
        worker.stdout.resume();
        worker.stderr.resume();
      });
      this.report = report;
      return report;
    } finally {
      this.busy = false;
    }
  }

  async scanWire(
    project: string,
    target: TargetProfile,
    signal?: AbortSignal,
    exclude?: string[],
  ): Promise<ScanReport | object> {
    const report = await this.scan(project, target, signal, exclude);
    const maxWireBytes = 3 * 1024 * 1024;
    if (Buffer.byteLength(JSON.stringify(report), "utf8") <= maxWireBytes) {
      return report;
    }
    return {
      compact: true,
      reason: "wire-budget-auto-compacted",
      schemaVersion: report.schemaVersion,
      scannerVersion: report.scannerVersion,
      target: report.target,
      snapshots: report.snapshots,
      coverage: {
        ...report.coverage,
        limitations: report.coverage.limitations.slice(0, 100),
      },
      summary: buildScanSummary(report),
      sampleFindings: report.findings.slice(0, 50),
      note: "Full scan report is cached in memory; call compat.summarize or compat.explain, or use compat.assess with compat.plan/compat.triage.",
    };
  }

  explain(findingId: string) {
    const finding = this.report?.findings.find((item) => item.id === findingId);
    if (!finding || !this.report)
      throw new Error("Finding is unavailable; scan this workspace first.");
    return {
      finding,
      snapshots: this.report.snapshots,
      coverage: this.report.coverage,
    };
  }

  summarize(): ScanSummary | AssessmentSummary {
    if (this.lastAssessment) return buildAssessmentSummary(this.lastAssessment);
    if (!this.report)
      throw new Error("Summary is unavailable; scan this workspace first.");
    return buildScanSummary(this.report);
  }

  plan(lang: "en" | "zh-CN" = "en") {
    if (!this.lastAssessment) {
      throw new Error(
        "Migration plan is unavailable; run compat.assess on this workspace first.",
      );
    }
    const localInternalModuleCalls = this.lastAssessment.apiAssessments.filter(
      (a) => a.status === "unknown" && a.reason === "local-internal-module",
    ).length;
    const externalUnknownApiCalls =
      this.lastAssessment.summary.apis.unknown - localInternalModuleCalls;
    const fullMarkdown = formatAssessmentReport(
      this.lastAssessment,
      "markdown",
      lang,
    );
    const detailHeading =
      lang === "zh-CN" ? "## 依赖兼容性评估" : "## Dependency assessments";
    const splitIdx = fullMarkdown.indexOf(detailHeading);
    const compactPlan =
      splitIdx > 0 ? fullMarkdown.slice(0, splitIdx).trim() : fullMarkdown;
    return {
      target: this.lastAssessment.target,
      snapshots: this.lastAssessment.snapshots,
      summary: this.lastAssessment.summary,
      localInternalModuleCalls,
      externalUnknownApiCalls,
      ...(this.lastAssessment.advisoryTriage
        ? { advisoryTriageSummary: this.lastAssessment.advisoryTriage.summary }
        : {}),
      markdown: compactPlan,
    };
  }

  triage(options: { tier?: string; category?: string; limit?: number } = {}) {
    if (!this.lastAssessment) {
      throw new Error(
        "Advisory triage is unavailable; run compat.assess on this workspace first.",
      );
    }
    const triage = this.lastAssessment.advisoryTriage;
    if (!triage) {
      throw new Error(
        "Advisory triage was not enabled for the last assessment.",
      );
    }
    const limit = Math.min(Math.max(options.limit ?? 30, 1), 200);
    const deps = triage.dependencies.filter(
      (d) =>
        (!options.tier || d.tier === options.tier) &&
        (!options.category || d.category === options.category),
    );
    const mods = triage.apiModules.filter(
      (m) =>
        (!options.tier || m.tier === options.tier) &&
        (!options.category || m.category === options.category),
    );
    return {
      disclaimer: triage.disclaimer,
      summary: triage.summary,
      dependencies: deps.slice(0, limit),
      dependenciesTotalMatched: deps.length,
      apiModules: mods.slice(0, limit),
      apiModulesTotalMatched: mods.length,
    };
  }

  private getBundledRulesText(): string | undefined {
    if (this.cachedRulesText !== undefined) return this.cachedRulesText;
    const path = resolveBundledDataPath("rules/harmonyos-api-rules.json");
    if (!path) return undefined;
    this.cachedRulesText = readFileSync(path, "utf8");
    return this.cachedRulesText;
  }

  private async getBundledKnowledge(): Promise<
    { store: KnowledgeStore; path: string; asOf: string } | undefined
  > {
    if (this.cachedBundledKnowledge) return this.cachedBundledKnowledge;
    const path = resolveBundledDataPath("knowledge/package-compatibility.json");
    if (!path) return undefined;
    const raw = JSON.parse(readFileSync(path, "utf8")) as {
      generatedAt?: unknown;
    };
    const asOf =
      typeof raw.generatedAt === "string"
        ? raw.generatedAt
        : new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const store = await loadKnowledgeStore(path, asOf);
    this.cachedBundledKnowledge = { store, path, asOf };
    return this.cachedBundledKnowledge;
  }

  private getBundledCatalog(): CatalogIndex | undefined {
    if (this.cachedCatalog) return this.cachedCatalog;
    return undefined;
  }

  private getBundledOhpmRegistry(): OhpmRegistryIndex | undefined {
    if (this.cachedOhpmRegistry) return this.cachedOhpmRegistry;
    const path = resolveBundledDataPath("catalog/ohpm-registry-index.json");
    if (!path) return undefined;
    this.cachedOhpmRegistry = parseOhpmRegistryIndex(
      readFileSync(path, "utf8"),
    );
    return this.cachedOhpmRegistry;
  }

  private async runAssessInWorker(
    resolvedProject: string,
    target: TargetProfile,
    signal: AbortSignal | undefined,
    exclude: string[] | undefined,
    rulesText: string | undefined,
    knowledgePath: string | undefined,
    knowledgeAsOf: string | undefined,
  ): Promise<AssessmentReport> {
    if (this.busy) throw new Error("A scan is already running.");
    this.busy = true;
    this.report = undefined;
    this.lastAssessment = undefined;
    try {
      if (!this.granted)
        throw new Error(
          "Report access is disabled; the operator must enable --allow-report-access.",
        );
      if (exclude?.length) normalizeExcludes(exclude);
      if (signal?.aborted) throw new Error("Scan cancelled.");
      const assessment = await new Promise<AssessmentReport>(
        (resolve, reject) => {
          const worker = new Worker(
            new URL("../dist/worker.js", import.meta.url),
            {
              workerData: {
                mode: "assess",
                path: resolvedProject,
                target,
                exclude,
                maxReportBytes: this.limits.maxReportBytes ?? 8 * 1024 * 1024,
                ...(rulesText === undefined ? {} : { rulesText }),
                ...(knowledgePath === undefined ? {} : { knowledgePath }),
                ...(knowledgeAsOf === undefined ? {} : { knowledgeAsOf }),
              },
              resourceLimits: {
                maxOldGenerationSizeMb: 512,
                maxYoungGenerationSizeMb: 64,
              },
              stdout: true,
              stderr: true,
            },
          );
          let settled = false;
          const finish = (error?: string, result?: AssessmentReport) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            signal?.removeEventListener("abort", cancel);
            void worker.terminate().then(
              () => {
                if (error) reject(new Error(error));
                else resolve(result!);
              },
              () => reject(new Error("Scan worker termination failed.")),
            );
          };
          const cancel = () => finish("Scan cancelled.");
          const timer = setTimeout(
            () => finish("Scan time limit exceeded."),
            this.limits.timeoutMs ?? 90000,
          );
          signal?.addEventListener("abort", cancel, { once: true });
          worker.once(
            "message",
            (message: { assessment?: AssessmentReport; error?: string }) =>
              finish(message.error, message.assessment),
          );
          worker.once("error", () =>
            finish("Scan worker failed; input may exceed resource limits."),
          );
          worker.once("exit", () =>
            finish("Scan worker stopped without a report."),
          );
          worker.stdout.resume();
          worker.stderr.resume();
        },
      );
      return assessment;
    } finally {
      this.busy = false;
    }
  }

  async assess(
    project: string,
    target: TargetProfile,
    signal?: AbortSignal,
    exclude?: string[],
    knowledge?: KnowledgeStore,
    asOf?: string,
    compact = false,
  ) {
    if (!this.granted)
      throw new Error(
        "Report access is disabled; the operator must enable --allow-report-access.",
      );
    const rulesText = this.getBundledRulesText();
    const resolvedProject = await this.projectPath(project);
    let report: AssessmentReport;
    if (!knowledge) {
      const bundled = await this.getBundledKnowledge();
      report = await this.runAssessInWorker(
        resolvedProject,
        target,
        signal,
        exclude,
        rulesText,
        bundled?.path,
        bundled?.asOf,
      );
    } else {
      const scan = await this.scan(project, target, signal, exclude);
      const tsconfigAliases = collectTsconfigAliasPatterns(resolvedProject);
      report = assessReport(scan, {
        ...(rulesText === undefined ? {} : { rulesText }),
        knowledge,
        asOf: asOf ?? new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
        ...(tsconfigAliases.length ? { tsconfigAliases } : {}),
        enableHeuristics: true,
        projectDir: resolvedProject,
      });
    }
    this.lastAssessment = report;
    const ohpmRegistry = this.getBundledOhpmRegistry();
    const ohpmGapLookup = ohpmRegistry
      ? matchUnknownDependenciesInOhpmRegistry(
          ohpmRegistry,
          report.dependencies,
        )
      : undefined;
    const full = ohpmGapLookup ? { ...report, ohpmGapLookup } : report;
    const maxWireBytes = 4 * 1024 * 1024;
    if (
      compact ||
      Buffer.byteLength(JSON.stringify(full), "utf8") > maxWireBytes
    ) {
      const localInternalModuleCalls = report.apiAssessments.filter(
        (a) => a.status === "unknown" && a.reason === "local-internal-module",
      ).length;
      return {
        compact: true,
        reason: compact ? "requested" : "wire-budget-auto-compacted",
        schemaVersion: report.schemaVersion,
        scannerVersion: report.scannerVersion,
        target: report.target,
        snapshots: report.snapshots,
        summary: report.summary,
        localInternalModuleCalls,
        externalUnknownApiCalls:
          report.summary.apis.unknown - localInternalModuleCalls,
        totalDependencies: report.dependencies.length,
        totalApiAssessments: report.apiAssessments.length,
        dependencies: report.dependencies.slice(0, 200),
        topIncompatibleApis: report.apiAssessments
          .filter((a) => a.status === "incompatible")
          .slice(0, 100),
        ...(report.advisoryTriage
          ? { advisoryTriageSummary: report.advisoryTriage.summary }
          : {}),
        ...(ohpmGapLookup ? { ohpmGapLookup } : {}),
        limitations: report.limitations.slice(0, 100),
        note: "Full assessment is cached in memory; call compat.plan or compat.triage for prioritized guidance and filtered drill-down.",
      };
    }
    return full;
  }

  async catalog(
    input: { project?: string; package?: string; includeTransitive?: boolean },
    signal?: AbortSignal,
  ) {
    const catalog = this.getBundledCatalog();
    const ohpmRegistry = this.getBundledOhpmRegistry();
    if (!catalog && !ohpmRegistry) {
      throw new Error(
        "No bundled catalog or OHPM registry index is available.",
      );
    }
    if (input.project) {
      const scan = await this.scan(
        input.project,
        { os: "HarmonyOS", release: "7.0.0", runtime: "arkts" },
        signal,
      );
      return {
        catalogLookup: catalog
          ? lookupCatalogScan(catalog, scan, {
              includeTransitive: Boolean(input.includeTransitive),
            })
          : null,
        ohpmRegistryLookup: ohpmRegistry
          ? lookupOhpmRegistryScan(ohpmRegistry, scan, {
              includeTransitive: Boolean(input.includeTransitive),
            })
          : null,
      };
    }
    const pkg = input.package;
    if (!pkg) {
      throw new Error("Provide either project or package for catalog lookup.");
    }
    return {
      catalogLookup:
        catalog && isValidPackageName(pkg)
          ? lookupCatalogPackage(catalog, pkg)
          : null,
      ohpmRegistryLookup:
        ohpmRegistry && isValidOhpmQuery(pkg)
          ? lookupOhpmRegistryPackage(ohpmRegistry, pkg)
          : null,
    };
  }
}
