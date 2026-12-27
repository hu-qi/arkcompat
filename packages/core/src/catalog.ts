import type { DeclaredDependency, ScanReport } from "@arkcompat/contracts";

export const catalogInputByteLimit = 32 * 1024 * 1024;
const PACKAGE_NAME_RE = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;

export interface CatalogOhpmCandidate {
  name: string;
  version: string | null;
  license: string | null;
  repository: string | null;
  publishTime: string | null;
  downloads: number | null;
  likes: number | null;
  popularity: number | null;
  sourceUrl: string;
  status: string;
}

export interface CatalogEntry {
  npm: {
    name: string;
    version: string | null;
    license: string | null;
    repository: string | null;
    sourceUrl: string;
    status: string;
  };
  category: string;
  ohpmCandidates: CatalogOhpmCandidate[];
  classification:
    "ohpm-release-candidate" | "no-same-name-ohpm-observed" | "lookup-error";
  reviewState: "candidate";
  evidenceNote: string;
}

export interface CatalogIndex {
  schemaVersion: "0.1.0";
  generatedAt: string;
  mode: string;
  summary: {
    totalSeeds: number;
    reviewedMappings: number;
  };
  entries: CatalogEntry[];
}

export interface CatalogMatchItem {
  packageName: string;
  specifier: string | null;
  scope: "direct" | "transitive" | "package";
  category: string;
  classification: CatalogEntry["classification"];
  reviewState: "candidate";
  ohpmCandidates: {
    name: string;
    version: string | null;
    downloads: number | null;
    likes: number | null;
    license: string | null;
  }[];
}

export interface CatalogLookupResult {
  kind: "catalog-lookup";
  mode: "package" | "project";
  includeTransitive: boolean;
  generatedAt: string;
  disclaimer: string;
  counts: {
    queried: number;
    matchedInCatalog: number;
    ohpmCandidateObserved: number;
    noSameNameOhpmObserved: number;
    lookupErrors: number;
    notInCatalog: number;
    reviewedMappings: 0;
  };
  scopeBreakdown: {
    direct: { queried: number; ohpmCandidateObserved: number };
    transitive: { queried: number; ohpmCandidateObserved: number };
  };
  ohpmHits: CatalogMatchItem[];
  noSameNameOhpm: string[];
  lookupErrorPackages: string[];
  notInCatalog: string[];
}

const DISCLAIMER =
  "Unreviewed candidate metadata only (reviewedMappings: 0). Does not establish API equivalence, runtime compatibility, or absence of a HarmonyOS port.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

export function isValidPackageName(name: string): boolean {
  return name.length > 0 && name.length <= 214 && PACKAGE_NAME_RE.test(name);
}

/** Parse and validate a bounded OHPM/npm catalog index JSON string. */
export function parseCatalogIndex(rawJson: string): CatalogIndex {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid catalog JSON: failed to parse input.");
  }
  if (
    !isRecord(parsed) ||
    parsed.schemaVersion !== "0.1.0" ||
    typeof parsed.generatedAt !== "string" ||
    !Array.isArray(parsed.entries) ||
    !isRecord(parsed.summary)
  ) {
    throw new Error(
      "Unsupported catalog format: expected catalog index schema 0.1.0.",
    );
  }
  for (const entry of parsed.entries) {
    if (
      !isRecord(entry) ||
      !isRecord(entry.npm) ||
      typeof entry.npm.name !== "string" ||
      typeof entry.category !== "string" ||
      !Array.isArray(entry.ohpmCandidates) ||
      entry.reviewState !== "candidate" ||
      ![
        "ohpm-release-candidate",
        "no-same-name-ohpm-observed",
        "lookup-error",
      ].includes(String(entry.classification))
    ) {
      throw new Error("Invalid catalog entry in index.");
    }
  }
  return parsed as unknown as CatalogIndex;
}

function buildIndexMap(catalog: CatalogIndex): Map<string, CatalogEntry> {
  const byName = new Map<string, CatalogEntry>();
  for (const entry of catalog.entries) {
    byName.set(entry.npm.name, entry);
  }
  return byName;
}

function toMatchItem(
  entry: CatalogEntry,
  specifier: string | null,
  scope: CatalogMatchItem["scope"],
): CatalogMatchItem {
  const observed = entry.ohpmCandidates
    .filter((c) => c.status === "observed")
    .map((c) => ({
      name: c.name,
      version: c.version,
      downloads: c.downloads,
      likes: c.likes,
      license: c.license,
    }))
    .sort(
      (a, b) =>
        (b.downloads ?? -1) - (a.downloads ?? -1) ||
        a.name.localeCompare(b.name),
    );
  return {
    packageName: entry.npm.name,
    specifier,
    scope,
    category: entry.category,
    classification: entry.classification,
    reviewState: "candidate",
    ohpmCandidates: observed,
  };
}

function summarizeQueries(
  catalog: CatalogIndex,
  mode: "package" | "project",
  includeTransitive: boolean,
  queries: {
    name: string;
    specifier: string | null;
    scope: CatalogMatchItem["scope"];
  }[],
): CatalogLookupResult {
  const byName = buildIndexMap(catalog);
  const ohpmHits: CatalogMatchItem[] = [];
  const noSameNameOhpm: string[] = [];
  const lookupErrorPackages: string[] = [];
  const notInCatalog: string[] = [];

  for (const query of queries) {
    const entry = byName.get(query.name);
    if (!entry) {
      notInCatalog.push(query.name);
      continue;
    }
    if (entry.classification === "ohpm-release-candidate") {
      ohpmHits.push(toMatchItem(entry, query.specifier, query.scope));
    } else if (entry.classification === "no-same-name-ohpm-observed") {
      noSameNameOhpm.push(query.name);
    } else {
      lookupErrorPackages.push(query.name);
    }
  }

  ohpmHits.sort((a, b) => {
    const dlA = a.ohpmCandidates[0]?.downloads ?? -1;
    const dlB = b.ohpmCandidates[0]?.downloads ?? -1;
    return dlB - dlA || a.packageName.localeCompare(b.packageName);
  });
  noSameNameOhpm.sort((a, b) => a.localeCompare(b));
  lookupErrorPackages.sort((a, b) => a.localeCompare(b));
  notInCatalog.sort((a, b) => a.localeCompare(b));

  const directQueries = queries.filter((q) => q.scope === "direct").length;
  const transitiveQueries = queries.filter(
    (q) => q.scope === "transitive",
  ).length;
  const directHits = ohpmHits.filter((h) => h.scope === "direct").length;
  const transitiveHits = ohpmHits.filter(
    (h) => h.scope === "transitive",
  ).length;

  return {
    kind: "catalog-lookup",
    mode,
    includeTransitive,
    generatedAt: catalog.generatedAt,
    disclaimer: DISCLAIMER,
    counts: {
      queried: queries.length,
      matchedInCatalog:
        ohpmHits.length + noSameNameOhpm.length + lookupErrorPackages.length,
      ohpmCandidateObserved: ohpmHits.length,
      noSameNameOhpmObserved: noSameNameOhpm.length,
      lookupErrors: lookupErrorPackages.length,
      notInCatalog: notInCatalog.length,
      reviewedMappings: 0,
    },
    scopeBreakdown: {
      direct: { queried: directQueries, ohpmCandidateObserved: directHits },
      transitive: {
        queried: transitiveQueries,
        ohpmCandidateObserved: transitiveHits,
      },
    },
    ohpmHits,
    noSameNameOhpm,
    lookupErrorPackages,
    notInCatalog,
  };
}

/** Query a single package name against the offline OHPM/npm catalog index. */
export function lookupCatalogPackage(
  catalog: CatalogIndex,
  packageName: string,
): CatalogLookupResult {
  if (!isValidPackageName(packageName)) {
    throw new Error(`Invalid package name: ${packageName}`);
  }
  return summarizeQueries(catalog, "package", false, [
    { name: packageName, specifier: null, scope: "package" },
  ]);
}

/** Match declared project dependencies (deduplicated by package name) against the catalog. */
export function lookupCatalogDependencies(
  catalog: CatalogIndex,
  dependencies: readonly DeclaredDependency[],
): CatalogLookupResult {
  const unique = new Map<string, string>();
  for (const dep of dependencies) {
    if (!unique.has(dep.name)) {
      unique.set(dep.name, dep.specifier);
    }
  }
  const queries = [...unique.entries()]
    .map(([name, specifier]) => ({
      name,
      specifier,
      scope: "direct" as const,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return summarizeQueries(catalog, "project", false, queries);
}

function collectScanQueries(
  scan: ScanReport,
  includeTransitive: boolean,
): {
  name: string;
  specifier: string | null;
  scope: "direct" | "transitive";
}[] {
  const direct = new Map<string, string>();
  const allDirect = [
    ...scan.dependencies,
    ...(scan.modules ?? []).flatMap((m) => m.dependencies),
  ];
  for (const dep of allDirect) {
    if (!direct.has(dep.name)) direct.set(dep.name, dep.specifier);
  }

  const queries: {
    name: string;
    specifier: string | null;
    scope: "direct" | "transitive";
  }[] = [...direct.entries()].map(([name, specifier]) => ({
    name,
    specifier,
    scope: "direct",
  }));

  if (includeTransitive) {
    const transitive = new Map<string, string | null>();
    const allNodes = [
      ...scan.dependencyGraph.nodes,
      ...(scan.modules ?? []).flatMap((m) => m.dependencyGraph.nodes),
    ];
    for (const node of allNodes) {
      if (!node.name || direct.has(node.name) || transitive.has(node.name))
        continue;
      transitive.set(node.name, node.version);
    }
    for (const [name, version] of transitive.entries()) {
      queries.push({ name, specifier: version, scope: "transitive" });
    }
  }

  queries.sort((a, b) => a.name.localeCompare(b.name));
  return queries;
}

/** Match direct and optionally transitive lockfile dependencies from a ScanReport against the catalog. */
export function lookupCatalogScan(
  catalog: CatalogIndex,
  scan: ScanReport,
  options: { includeTransitive?: boolean } = {},
): CatalogLookupResult {
  const includeTransitive = options.includeTransitive ?? false;
  return summarizeQueries(
    catalog,
    "project",
    includeTransitive,
    collectScanQueries(scan, includeTransitive),
  );
}

/** Render a catalog lookup result as Markdown or JSON. */
export function formatCatalogLookup(
  result: CatalogLookupResult,
  format: "markdown" | "json" = "markdown",
): string {
  if (format === "json") return JSON.stringify(result, null, 2);
  if (format !== "markdown") throw new Error("Unsupported catalog format");

  const lines: string[] = [
    "# ArkCompat OHPM Catalog Lookup",
    "",
    `> **Candidate-only metadata**: ${escapeMarkdown(result.disclaimer)}`,
    "",
    "## Summary",
    "",
    "| Metric | Count |",
    "| --- | ---: |",
    `| Mode | ${result.mode}${result.includeTransitive ? " (direct \\+ transitive)" : ""} |`,
    `| Catalog generatedAt | ${escapeMarkdown(result.generatedAt)} |`,
    `| Queried packages | ${result.counts.queried} |`,
    `| Matched in catalog | ${result.counts.matchedInCatalog} |`,
    `| OHPM candidates observed (unreviewed) | ${result.counts.ohpmCandidateObserved} |`,
    `| No same-name OHPM observed | ${result.counts.noSameNameOhpmObserved} |`,
    `| Catalog lookup errors | ${result.counts.lookupErrors} |`,
    `| Not in catalog | ${result.counts.notInCatalog} |`,
    `| Reviewed substitutes | ${result.counts.reviewedMappings} |`,
    "",
    "## Observed OHPM Candidates (Unreviewed)",
    "",
  ];

  if (!result.ohpmHits.length) {
    lines.push("No OHPM candidates matched in this catalog snapshot.");
  } else {
    lines.push(
      "| Package | Scope | Specifier | Category | OHPM Candidate(s) | Top Downloads | License |",
      "| --- | --- | --- | --- | --- | ---: | --- |",
    );
    for (const hit of result.ohpmHits) {
      const cands = hit.ohpmCandidates
        .map((c) => `${c.name}@${c.version ?? "unknown"}`)
        .join(", ");
      const top = hit.ohpmCandidates[0];
      const dl =
        top?.downloads === null || top?.downloads === undefined
          ? "-"
          : String(top.downloads);
      lines.push(
        `| ${escapeMarkdown(hit.packageName)} | ${hit.scope} | ${escapeMarkdown(hit.specifier ?? "-")} | ${escapeMarkdown(hit.category)} | ${escapeMarkdown(cands)} | ${dl} | ${escapeMarkdown(top?.license ?? "-")} |`,
      );
    }
  }

  if (result.noSameNameOhpm.length > 0) {
    lines.push("", "## No Same-Name OHPM Observed", "");
    lines.push(result.noSameNameOhpm.map(escapeMarkdown).join(", "));
  }
  if (result.notInCatalog.length > 0) {
    lines.push("", "## Not In Catalog", "");
    lines.push(result.notInCatalog.map(escapeMarkdown).join(", "));
  }
  return lines.join("\n");
}

export const ohpmRegistryInputByteLimit = 32 * 1024 * 1024;
const OHPM_NAME_RE = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/i;

export interface OhpmRegistryPackage {
  name: string;
  org: string | null;
  packageType: string;
  version: string | null;
  license: string | null;
  repository: string | null;
  publishTime: string | null;
  downloads: number | null;
  likes: number | null;
  popularity: number | null;
  keywords: string[];
  dependencies: string[];
  dependentsCount: number | null;
  sourceUrl: string;
  reviewState: "candidate";
}

export interface OhpmRegistryIndex {
  schemaVersion: "0.1.0";
  generatedAt: string;
  mode: string;
  coverageBoundary: string;
  summary: {
    totalDiscovered: number;
    reportedRegistryTotal: number | null;
    coveragePercentOfReported: number | null;
    reviewedMappings: 0;
  };
  packages: OhpmRegistryPackage[];
}

export interface OhpmRegistryMatchItem {
  queryName: string;
  specifier: string | null;
  scope: "direct" | "transitive" | "query";
  matchType: "exact" | "ohos-scoped" | "keyword";
  packages: {
    name: string;
    org: string | null;
    version: string | null;
    downloads: number | null;
    likes: number | null;
    license: string | null;
    dependentsCount: number | null;
  }[];
}

export interface OhpmRegistryLookupResult {
  kind: "ohpm-registry-lookup";
  mode: "query" | "project";
  includeTransitive: boolean;
  generatedAt: string;
  disclaimer: string;
  registrySummary: {
    totalDiscovered: number;
    reportedRegistryTotal: number | null;
    coveragePercentOfReported: number | null;
    reviewedMappings: 0;
  };
  counts: {
    queried: number;
    matched: number;
    exactMatches: number;
    ohosScopedMatches: number;
    keywordMatches: number;
    unmatched: number;
    reviewedMappings: 0;
  };
  matches: OhpmRegistryMatchItem[];
  unmatched: string[];
}

/** Validate an OHPM package query identifier without throwing on mixed case. */
export function isValidOhpmQuery(name: string): boolean {
  return (
    name.length > 0 &&
    name.length <= 214 &&
    !name.includes("..") &&
    OHPM_NAME_RE.test(name)
  );
}

/** Parse and validate a bounded full OHPM registry index JSON string. */
export function parseOhpmRegistryIndex(rawJson: string): OhpmRegistryIndex {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid OHPM registry JSON: failed to parse input.");
  }
  if (
    !isRecord(parsed) ||
    parsed.schemaVersion !== "0.1.0" ||
    typeof parsed.generatedAt !== "string" ||
    !Array.isArray(parsed.packages) ||
    !isRecord(parsed.summary) ||
    typeof parsed.summary.totalDiscovered !== "number"
  ) {
    throw new Error("Unsupported OHPM registry format: expected schema 0.1.0.");
  }
  for (const pkg of parsed.packages) {
    if (
      !isRecord(pkg) ||
      typeof pkg.name !== "string" ||
      pkg.reviewState !== "candidate"
    ) {
      throw new Error("Invalid package entry in OHPM registry index.");
    }
  }
  return parsed as unknown as OhpmRegistryIndex;
}

function summarizeOhpmPackage(pkg: OhpmRegistryPackage) {
  return {
    name: pkg.name,
    org: pkg.org ?? null,
    version: pkg.version ?? null,
    downloads: pkg.downloads ?? null,
    likes: pkg.likes ?? null,
    license: pkg.license ?? null,
    dependentsCount: pkg.dependentsCount ?? null,
  };
}

function buildOhpmMap(
  index: OhpmRegistryIndex,
): Map<string, OhpmRegistryPackage> {
  const map = new Map<string, OhpmRegistryPackage>();
  for (const pkg of index.packages) {
    map.set(pkg.name.toLowerCase(), pkg);
  }
  return map;
}

function runOhpmQueries(
  index: OhpmRegistryIndex,
  mode: "query" | "project",
  includeTransitive: boolean,
  allowKeywordFallback: boolean,
  queries: {
    name: string;
    specifier: string | null;
    scope: OhpmRegistryMatchItem["scope"];
  }[],
): OhpmRegistryLookupResult {
  const byLower = buildOhpmMap(index);
  const matches: OhpmRegistryMatchItem[] = [];
  const unmatched: string[] = [];

  for (const query of queries) {
    const lower = query.name.toLowerCase();
    const exact = byLower.get(lower);
    if (exact) {
      matches.push({
        queryName: query.name,
        specifier: query.specifier,
        scope: query.scope,
        matchType: "exact",
        packages: [summarizeOhpmPackage(exact)],
      });
      continue;
    }

    if (!lower.startsWith("@")) {
      const scoped = byLower.get(`@ohos/${lower}`);
      if (scoped) {
        matches.push({
          queryName: query.name,
          specifier: query.specifier,
          scope: query.scope,
          matchType: "ohos-scoped",
          packages: [summarizeOhpmPackage(scoped)],
        });
        continue;
      }
    }

    if (allowKeywordFallback) {
      const keywordHits = index.packages
        .filter(
          (pkg) =>
            pkg.name.toLowerCase().includes(lower) ||
            (Array.isArray(pkg.keywords) &&
              pkg.keywords.some((k) => k.toLowerCase().includes(lower))),
        )
        .sort(
          (a, b) =>
            (b.downloads ?? -1) - (a.downloads ?? -1) ||
            a.name.localeCompare(b.name),
        )
        .slice(0, 10)
        .map(summarizeOhpmPackage);
      if (keywordHits.length > 0) {
        matches.push({
          queryName: query.name,
          specifier: query.specifier,
          scope: query.scope,
          matchType: "keyword",
          packages: keywordHits,
        });
        continue;
      }
    }

    unmatched.push(query.name);
  }

  matches.sort((a, b) => {
    const dlA = a.packages[0]?.downloads ?? -1;
    const dlB = b.packages[0]?.downloads ?? -1;
    return dlB - dlA || a.queryName.localeCompare(b.queryName);
  });
  unmatched.sort((a, b) => a.localeCompare(b));

  return {
    kind: "ohpm-registry-lookup",
    mode,
    includeTransitive,
    generatedAt: index.generatedAt,
    disclaimer: DISCLAIMER,
    registrySummary: {
      totalDiscovered: index.summary.totalDiscovered,
      reportedRegistryTotal: index.summary.reportedRegistryTotal ?? null,
      coveragePercentOfReported:
        index.summary.coveragePercentOfReported ?? null,
      reviewedMappings: 0,
    },
    counts: {
      queried: queries.length,
      matched: matches.length,
      exactMatches: matches.filter((m) => m.matchType === "exact").length,
      ohosScopedMatches: matches.filter((m) => m.matchType === "ohos-scoped")
        .length,
      keywordMatches: matches.filter((m) => m.matchType === "keyword").length,
      unmatched: unmatched.length,
      reviewedMappings: 0,
    },
    matches,
    unmatched,
  };
}

/** Query a single package or keyword against the OHPM registry index. */
export function lookupOhpmRegistryPackage(
  index: OhpmRegistryIndex,
  query: string,
): OhpmRegistryLookupResult {
  if (!isValidOhpmQuery(query)) {
    throw new Error(`Invalid OHPM package query: ${query}`);
  }
  return runOhpmQueries(index, "query", false, true, [
    { name: query, specifier: null, scope: "query" },
  ]);
}

/** Match declared and optionally transitive project dependencies against the OHPM registry index. */
export function lookupOhpmRegistryScan(
  index: OhpmRegistryIndex,
  scan: ScanReport,
  options: { includeTransitive?: boolean } = {},
): OhpmRegistryLookupResult {
  const includeTransitive = options.includeTransitive ?? false;
  return runOhpmQueries(
    index,
    "project",
    includeTransitive,
    false,
    collectScanQueries(scan, includeTransitive),
  );
}

/** Render an OHPM registry lookup result as Markdown or JSON. */
export function formatOhpmRegistryLookup(
  result: OhpmRegistryLookupResult,
  format: "markdown" | "json" = "markdown",
): string {
  if (format === "json") return JSON.stringify(result, null, 2);
  if (format !== "markdown") throw new Error("Unsupported catalog format");

  const coverageText = result.registrySummary.reportedRegistryTotal
    ? `${result.registrySummary.totalDiscovered} / ${result.registrySummary.reportedRegistryTotal} (${result.registrySummary.coveragePercentOfReported ?? "?"}%)`
    : String(result.registrySummary.totalDiscovered);

  const lines: string[] = [
    "# ArkCompat OHPM Registry Lookup",
    "",
    `> **Candidate-only metadata**: ${escapeMarkdown(result.disclaimer)}`,
    "",
    "## Summary",
    "",
    "| Metric | Value |",
    "| --- | ---: |",
    `| Mode | ${result.mode}${result.includeTransitive ? " (direct \\+ transitive)" : ""} |`,
    `| Registry coverage | ${escapeMarkdown(coverageText)} |`,
    `| Queried packages | ${result.counts.queried} |`,
    `| Matched in OHPM registry | ${result.counts.matched} |`,
    `| Exact matches | ${result.counts.exactMatches} |`,
    `| @ohos/* scoped matches | ${result.counts.ohosScopedMatches} |`,
    `| Keyword matches | ${result.counts.keywordMatches} |`,
    `| Unmatched | ${result.counts.unmatched} |`,
    `| Reviewed substitutes | ${result.counts.reviewedMappings} |`,
    "",
    "## OHPM Registry Matches (Unreviewed)",
    "",
  ];

  if (!result.matches.length) {
    lines.push("No OHPM packages matched in this registry snapshot.");
  } else {
    lines.push(
      "| Query | Scope | Match | OHPM Package(s) | Top Downloads | License |",
      "| --- | --- | --- | --- | ---: | --- |",
    );
    for (const item of result.matches) {
      const pkgs = item.packages
        .map((p) => `${p.name}@${p.version ?? "unknown"}`)
        .join(", ");
      const top = item.packages[0];
      const dl =
        top?.downloads === null || top?.downloads === undefined
          ? "-"
          : String(top.downloads);
      lines.push(
        `| ${escapeMarkdown(item.queryName)} | ${item.scope} | ${item.matchType} | ${escapeMarkdown(pkgs)} | ${dl} | ${escapeMarkdown(top?.license ?? "-")} |`,
      );
    }
  }

  if (result.unmatched.length > 0) {
    lines.push("", "## Unmatched Queries", "");
    lines.push(result.unmatched.map(escapeMarkdown).join(", "));
  }
  return lines.join("\n");
}

export interface UnreviewedOhpmCandidateHint {
  packageName: string;
  section: DeclaredDependency["section"];
  specifier: string;
  matchType: "exact" | "ohos-scoped";
  candidate: {
    name: string;
    version: string | null;
    downloads: number | null;
    license: string | null;
    repository: string | null;
  };
}

export interface UnknownOhpmGapResult {
  totalUnknownRuntimeDeps: number;
  totalUnknownToolingDeps: number;
  candidateHits: UnreviewedOhpmCandidateHint[];
  runtimeGapLeads: string[];
  toolingGapLeads: string[];
}

/**
 * Match unknown dependencies from an AssessmentReport against the offline OHPM
 * registry without promoting unreviewed entries to reviewed substitutes.
 */
export function matchUnknownDependenciesInOhpmRegistry(
  index: OhpmRegistryIndex,
  dependencies: readonly {
    name: string;
    section: DeclaredDependency["section"];
    specifier: string;
    availability: string;
  }[],
): UnknownOhpmGapResult {
  const byLower = buildOhpmMap(index);
  const candidateHits: UnreviewedOhpmCandidateHint[] = [];
  const runtimeGapLeads = new Set<string>();
  const toolingGapLeads = new Set<string>();
  let totalUnknownRuntimeDeps = 0;
  let totalUnknownToolingDeps = 0;

  for (const dep of dependencies) {
    if (dep.availability !== "unknown") continue;
    const isTooling = dep.section === "devDependencies";
    if (isTooling) totalUnknownToolingDeps++;
    else totalUnknownRuntimeDeps++;

    const lower = dep.name.toLowerCase();
    const exact = byLower.get(lower);
    const scoped = !lower.startsWith("@")
      ? byLower.get(`@ohos/${lower}`)
      : undefined;
    const hit = exact ?? scoped;
    if (hit) {
      candidateHits.push({
        packageName: dep.name,
        section: dep.section,
        specifier: dep.specifier,
        matchType: exact ? "exact" : "ohos-scoped",
        candidate: {
          name: hit.name,
          version: hit.version ?? null,
          downloads: hit.downloads ?? null,
          license: hit.license ?? null,
          repository: hit.repository ?? null,
        },
      });
    } else if (isTooling) {
      toolingGapLeads.add(dep.name);
    } else {
      runtimeGapLeads.add(dep.name);
    }
  }

  candidateHits.sort(
    (a, b) =>
      (a.section === "devDependencies" ? 1 : 0) -
        (b.section === "devDependencies" ? 1 : 0) ||
      (b.candidate.downloads ?? -1) - (a.candidate.downloads ?? -1) ||
      a.packageName.localeCompare(b.packageName),
  );

  return {
    totalUnknownRuntimeDeps,
    totalUnknownToolingDeps,
    candidateHits,
    runtimeGapLeads: [...runtimeGapLeads].sort((a, b) => a.localeCompare(b)),
    toolingGapLeads: [...toolingGapLeads].sort((a, b) => a.localeCompare(b)),
  };
}

/** Render unreviewed OHPM candidate hints and gap leads as Markdown. */
export function formatUnknownOhpmGapMarkdown(
  gap: UnknownOhpmGapResult,
  lang: "en" | "zh-CN" = "en",
): string {
  const zh = lang === "zh-CN";
  const lines: string[] = [
    zh
      ? "## 未知依赖的 OHPM 候选线索（未审核）"
      : "## OHPM Registry Candidates for Unknown Dependencies (Unreviewed)",
    "",
  ];
  if (!gap.candidateHits.length) {
    lines.push(
      zh
        ? "未在 OHPM 索引中找到未知依赖的未审核候选。"
        : "No unreviewed OHPM registry matches found for unknown deps.",
    );
  } else {
    lines.push(
      zh
        ? "| 依赖 | 分组 | 匹配方式 | OHPM 候选 | 下载量 | 许可证 |"
        : "| Dependency | Section | Match | OHPM Candidate | Downloads | License |",
      "| --- | --- | --- | --- | ---: | --- |",
    );
    for (const item of gap.candidateHits) {
      const dl =
        item.candidate.downloads === null
          ? "-"
          : String(item.candidate.downloads);
      lines.push(
        `| ${escapeMarkdown(item.packageName)} | ${escapeMarkdown(item.section)} | ${item.matchType} | ${escapeMarkdown(`${item.candidate.name}@${item.candidate.version ?? "unknown"}`)} | ${dl} | ${escapeMarkdown(item.candidate.license ?? "-")} |`,
      );
    }
  }
  lines.push(
    "",
    zh
      ? "## 适配缺口线索（OHPM 索引中未找到）"
      : "## Adaptation Gap Leads (Not Found in OHPM Registry)",
    "",
  );
  const noneLabel = zh ? "无" : "none";
  lines.push(
    zh
      ? `- 运行时依赖 (${gap.runtimeGapLeads.length})：${gap.runtimeGapLeads.length ? gap.runtimeGapLeads.map(escapeMarkdown).join("、") : noneLabel}`
      : `- Runtime dependencies (${gap.runtimeGapLeads.length}): ${gap.runtimeGapLeads.length ? gap.runtimeGapLeads.map(escapeMarkdown).join(", ") : noneLabel}`,
  );
  lines.push(
    zh
      ? `- 开发工具依赖 (${gap.toolingGapLeads.length})：${gap.toolingGapLeads.length ? gap.toolingGapLeads.map(escapeMarkdown).join("、") : noneLabel}`
      : `- Tooling devDependencies (${gap.toolingGapLeads.length}): ${gap.toolingGapLeads.length ? gap.toolingGapLeads.map(escapeMarkdown).join(", ") : noneLabel}`,
  );
  return lines.join("\n");
}
