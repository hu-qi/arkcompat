import type { DeclaredDependency, ScanReport } from "@arkcompat/contracts";

export const catalogInputByteLimit = 8 * 1024 * 1024;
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

/** Match direct and optionally transitive lockfile dependencies from a ScanReport against the catalog. */
export function lookupCatalogScan(
  catalog: CatalogIndex,
  scan: ScanReport,
  options: { includeTransitive?: boolean } = {},
): CatalogLookupResult {
  const includeTransitive = options.includeTransitive ?? false;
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
    scope: CatalogMatchItem["scope"];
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
  return summarizeQueries(catalog, "project", includeTransitive, queries);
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
