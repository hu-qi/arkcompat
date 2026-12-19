import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  formatCatalogLookup,
  lookupCatalogDependencies,
  lookupCatalogPackage,
  lookupCatalogScan,
  parseCatalogIndex,
  scanProject,
} from "@arkcompat/core";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});

const realCatalogRaw = await readFile(
  "data/catalog/ohpm-npm-sample-index.json",
  "utf8",
);

it("parses real 406-package catalog and queries single packages honestly", () => {
  const catalog = parseCatalogIndex(realCatalogRaw);
  const hit = lookupCatalogPackage(catalog, "dayjs");
  expect(hit.mode).toBe("package");
  expect(hit.counts).toEqual({
    queried: 1,
    matchedInCatalog: 1,
    ohpmCandidateObserved: 1,
    noSameNameOhpmObserved: 0,
    lookupErrors: 0,
    notInCatalog: 0,
    reviewedMappings: 0,
  });
  expect(hit.ohpmHits[0]?.ohpmCandidates[0]?.name).toBe("dayjs");

  const miss = lookupCatalogPackage(catalog, "zod");
  expect(miss.counts.noSameNameOhpmObserved).toBe(1);
  expect(miss.noSameNameOhpm).toEqual(["zod"]);

  const unknown = lookupCatalogPackage(catalog, "brand-new-unlisted-pkg");
  expect(unknown.counts.notInCatalog).toBe(1);
  expect(unknown.notInCatalog).toEqual(["brand-new-unlisted-pkg"]);
});

it("deduplicates and sorts project dependencies by OHPM downloads and covers error/escape branches", () => {
  const synthetic = parseCatalogIndex(
    JSON.stringify({
      schemaVersion: "0.1.0",
      generatedAt: "2026-12-19T00:00:00Z",
      mode: "offline",
      summary: { totalSeeds: 3, reviewedMappings: 0 },
      entries: [
        {
          npm: {
            name: "pkg-low",
            version: "1.0.0",
            license: "MIT",
            repository: null,
            sourceUrl: "https://example.invalid",
            status: "observed",
          },
          category: "utility",
          ohpmCandidates: [
            {
              name: "@ohos/low-a",
              version: null,
              license: null,
              repository: null,
              publishTime: null,
              downloads: null,
              likes: null,
              popularity: null,
              sourceUrl: "https://example.invalid",
              status: "observed",
            },
            {
              name: "@ohos/low-b",
              version: "1.0.0",
              license: "MIT",
              repository: null,
              publishTime: null,
              downloads: 100,
              likes: 1,
              popularity: 1,
              sourceUrl: "https://example.invalid",
              status: "observed",
            },
            {
              name: "@ohos/miss",
              version: null,
              license: null,
              repository: null,
              publishTime: null,
              downloads: null,
              likes: null,
              popularity: null,
              sourceUrl: "https://example.invalid",
              status: "not-found",
            },
          ],
          classification: "ohpm-release-candidate",
          reviewState: "candidate",
          evidenceNote: "candidate",
        },
        {
          npm: {
            name: "pkg-err",
            version: null,
            license: null,
            repository: null,
            sourceUrl: "https://example.invalid",
            status: "error:timeout",
          },
          category: "http",
          ohpmCandidates: [],
          classification: "lookup-error",
          reviewState: "candidate",
          evidenceNote: "candidate",
        },
        {
          npm: {
            name: "<script>xss",
            version: "1.0.0",
            license: "MIT",
            repository: null,
            sourceUrl: "https://example.invalid",
            status: "observed",
          },
          category: "http",
          ohpmCandidates: [],
          classification: "no-same-name-ohpm-observed",
          reviewState: "candidate",
          evidenceNote: "candidate",
        },
      ],
    }),
  );

  const res = lookupCatalogDependencies(synthetic, [
    {
      name: "pkg-low",
      specifier: "^1.0.0",
      section: "dependencies",
      status: "unknown",
    },
    {
      name: "pkg-low",
      specifier: "^2.0.0",
      section: "devDependencies",
      status: "unknown",
    },
    {
      name: "pkg-err",
      specifier: "1.0.0",
      section: "dependencies",
      status: "unknown",
    },
    {
      name: "<script>xss",
      specifier: "1.0.0",
      section: "dependencies",
      status: "unknown",
    },
  ]);
  expect(res.counts.queried).toBe(3);
  expect(res.counts.lookupErrors).toBe(1);
  expect(res.ohpmHits[0]?.ohpmCandidates.map((c) => c.name)).toEqual([
    "@ohos/low-b",
    "@ohos/low-a",
  ]);
  const md = formatCatalogLookup(res, "markdown");
  expect(md).not.toContain("<script>");
  expect(md).toContain("&lt;script&gt;xss");
  expect(md).toContain("@ohos/low\\-a@unknown");
  expect(formatCatalogLookup(res, "json")).toContain(
    '"kind": "catalog-lookup"',
  );
  expect(() => formatCatalogLookup(res, "html" as "markdown")).toThrow(
    /Unsupported catalog format/,
  );

  const emptyRes = lookupCatalogDependencies(synthetic, []);
  expect(formatCatalogLookup(emptyRes)).toContain("No OHPM candidates matched");

  // Multi-hit sorting tie-break, control character escaping, and notInCatalog Markdown
  const multiHitCatalog = parseCatalogIndex(
    JSON.stringify({
      schemaVersion: "0.1.0",
      generatedAt: "2026-12-19T00:00:00Z",
      mode: "offline",
      summary: { totalSeeds: 2, reviewedMappings: 0 },
      entries: [
        {
          npm: {
            name: "z-pkg",
            version: "1.0.0",
            license: "MIT",
            repository: null,
            sourceUrl: "https://example.invalid",
            status: "observed",
          },
          category: "util\u001b",
          ohpmCandidates: [],
          classification: "ohpm-release-candidate",
          reviewState: "candidate",
          evidenceNote: "candidate",
        },
        {
          npm: {
            name: "a-pkg",
            version: "1.0.0",
            license: "MIT",
            repository: null,
            sourceUrl: "https://example.invalid",
            status: "observed",
          },
          category: "util",
          ohpmCandidates: [],
          classification: "ohpm-release-candidate",
          reviewState: "candidate",
          evidenceNote: "candidate",
        },
      ],
    }),
  );
  const multiRes = lookupCatalogDependencies(multiHitCatalog, [
    {
      name: "z-pkg",
      specifier: "1.0.0",
      section: "dependencies",
      status: "unknown",
    },
    {
      name: "a-pkg",
      specifier: "1.0.0",
      section: "dependencies",
      status: "unknown",
    },
    {
      name: "unlisted-pkg",
      specifier: "1.0.0",
      section: "dependencies",
      status: "unknown",
    },
  ]);
  expect(multiRes.ohpmHits.map((h) => h.packageName)).toEqual([
    "a-pkg",
    "z-pkg",
  ]);
  const multiMd = formatCatalogLookup(multiRes);
  expect(multiMd).toContain("Not In Catalog");
  expect(multiMd).toContain("unlisted\\-pkg");
  expect(multiMd).not.toMatch(/\u001b/);
});

it.each([
  ["not-json", /Invalid catalog JSON/],
  ['{"schemaVersion":"9.9.9"}', /Unsupported catalog format/],
  [
    '{"schemaVersion":"0.1.0","generatedAt":"2026","summary":{},"entries":[{}]}',
    /Invalid catalog entry/,
  ],
])("rejects malformed catalog input: %s", (input, pattern) => {
  expect(() => parseCatalogIndex(input)).toThrow(pattern);
});

it("rejects invalid package name in lookupCatalogPackage", () => {
  const catalog = parseCatalogIndex(realCatalogRaw);
  expect(() => lookupCatalogPackage(catalog, "../bad")).toThrow(
    /Invalid package name/,
  );
});

it("supports CLI catalog lookup for both project directories and package names", async () => {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-cat-cli-"));
  roots.push(root);
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "demo-app",
      dependencies: {
        axios: "^1.0.0",
        dayjs: "^1.11.0",
        zod: "^3.0.0",
        "unlisted-demo-lib": "^1.0.0",
      },
    }),
  );

  const projectJson = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "apps/cli/dist/index.js",
        "catalog",
        root,
        "--catalog",
        "data/catalog/ohpm-npm-sample-index.json",
        "--format",
        "json",
      ],
      { encoding: "utf8" },
    ),
  ) as {
    mode: string;
    counts: {
      queried: number;
      ohpmCandidateObserved: number;
      noSameNameOhpmObserved: number;
      notInCatalog: number;
      reviewedMappings: number;
    };
  };
  expect(projectJson.mode).toBe("project");
  expect(projectJson.counts).toEqual({
    queried: 4,
    matchedInCatalog: 3,
    ohpmCandidateObserved: 2,
    noSameNameOhpmObserved: 1,
    lookupErrors: 0,
    notInCatalog: 1,
    reviewedMappings: 0,
  });

  const pkgMd = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "catalog",
      "pako",
      "--catalog",
      "data/catalog/ohpm-npm-sample-index.json",
    ],
    { encoding: "utf8" },
  );
  expect(pkgMd).toContain("pako@2\\.1\\.0");

  const badPath = spawnSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "catalog",
      "./nonexistent-dir",
      "--catalog",
      "data/catalog/ohpm-npm-sample-index.json",
    ],
    { encoding: "utf8" },
  );
  expect(badPath.status).toBe(1);
  expect(badPath.stderr).toContain("Invalid catalog target");

  const link = join(root, "link.json");
  await symlink(join(root, "package.json"), link);
  const badCat = spawnSync(
    process.execPath,
    ["apps/cli/dist/index.js", "catalog", "axios", "--catalog", link],
    { encoding: "utf8" },
  );
  expect(badCat.status).toBe(1);

  const transPkgErr = spawnSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "catalog",
      "axios",
      "--catalog",
      "data/catalog/ohpm-npm-sample-index.json",
      "--transitive",
    ],
    { encoding: "utf8" },
  );
  expect(transPkgErr.status).toBe(1);
  expect(transPkgErr.stderr).toContain(
    "--transitive requires a project directory",
  );
});

it("includes transitive lockfile nodes with separate direct/transitive breakdown when --transitive is enabled", async () => {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-cat-trans-"));
  roots.push(root);
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "trans-app",
      dependencies: { zod: "^3.0.0" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "trans-app",
      lockfileVersion: 3,
      packages: {
        "": { name: "trans-app", dependencies: { zod: "^3.0.0" } },
        "node_modules/zod": { version: "3.24.0" },
        "node_modules/pako": { version: "2.1.0" },
        "node_modules/dayjs": { version: "1.11.13" },
      },
    }),
  );

  const catalog = parseCatalogIndex(realCatalogRaw);
  const scan = await scanProject(root, {
    os: "HarmonyOS",
    release: "7.0.0",
    runtime: "arkts",
  });
  const directOnly = lookupCatalogScan(catalog, scan);
  expect(directOnly.counts.ohpmCandidateObserved).toBe(0);
  expect(directOnly.scopeBreakdown).toEqual({
    direct: { queried: 1, ohpmCandidateObserved: 0 },
    transitive: { queried: 0, ohpmCandidateObserved: 0 },
  });

  const withTransitive = lookupCatalogScan(catalog, scan, {
    includeTransitive: true,
  });
  expect(withTransitive.includeTransitive).toBe(true);
  expect(withTransitive.scopeBreakdown).toEqual({
    direct: { queried: 1, ohpmCandidateObserved: 0 },
    transitive: { queried: 2, ohpmCandidateObserved: 2 },
  });
  expect(withTransitive.ohpmHits.map((h) => [h.packageName, h.scope])).toEqual([
    ["pako", "transitive"],
    ["dayjs", "transitive"],
  ]);

  const cliTrans = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "apps/cli/dist/index.js",
        "catalog",
        root,
        "--catalog",
        "data/catalog/ohpm-npm-sample-index.json",
        "--transitive",
        "--format",
        "json",
      ],
      { encoding: "utf8" },
    ),
  ) as {
    includeTransitive: boolean;
    counts: { ohpmCandidateObserved: number };
    scopeBreakdown: { transitive: { ohpmCandidateObserved: number } };
  };
  expect(cliTrans.includeTransitive).toBe(true);
  expect(cliTrans.counts.ohpmCandidateObserved).toBe(2);
  expect(cliTrans.scopeBreakdown.transitive.ohpmCandidateObserved).toBe(2);
  expect(formatCatalogLookup(withTransitive, "markdown")).toContain(
    "project (direct \\+ transitive)",
  );
});
