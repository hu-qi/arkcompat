import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  assessReport,
  buildAssessmentSummary,
  buildScanSummary,
  formatAssessmentReport,
  formatReport,
  formatReportSummary,
  scanProject,
} from "../packages/core/src/index.js";
import { publicSpecifier } from "../packages/core/src/declarations.js";
import { npmGraph } from "../packages/core/src/npm-lock.js";
import { readOhpmLock } from "../packages/core/src/ohpm-lock.js";
import {
  pnpmGraph,
  pnpmImporterGraph,
} from "../packages/core/src/pnpm-lock.js";
import { predictDependencyGraph } from "../packages/evaluation/src/index.js";
import { registryRangeStatus } from "../packages/core/src/registry-range.js";
import { analyzeSource } from "../packages/core/src/source.js";
import {
  importKnowledge,
  loadKnowledgeStore,
} from "../packages/knowledge/src/index.js";

const target = {
  os: "HarmonyOS" as const,
  release: "6.0.0",
  runtime: "arkts" as const,
  apiLevel: 20,
};
const roots: string[] = [];
async function tmpProject() {
  const dir = await mkdtemp(join(tmpdir(), "arkcompat-community-"));
  roots.push(dir);
  return dir;
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((d) => rm(d, { recursive: true, force: true })),
  );
});

it("#11: pnpm peerDependencies omitted from importer stay unsupported without mismatch/missing", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "root",
      version: "1.0.0",
      peerDependencies: { peer: "^2" },
    }),
  );
  await writeFile(
    join(root, "pnpm-lock.yaml"),
    'lockfileVersion: "9.0"\nimporters:\n  ".": {}\npackages: {}\nsnapshots: {}\n',
  );
  const report = await scanProject(root, target);
  expect(
    report.coverage.limitations.some(
      (l) => l.code === "manifest-lockfile-mismatch",
    ),
  ).toBe(false);
  expect(
    report.coverage.limitations.some(
      (l) => l.code === "dependency-edge-missing",
    ),
  ).toBe(false);
  expect(report.dependencyGraph.edges[0]?.resolution).toBe("unsupported");

  // Workspace child package with omitted peerDependencies keeps pnpm-lockfile-partial
  const ws = await tmpProject();
  await mkdir(join(ws, "packages/alpha"), { recursive: true });
  await writeFile(
    join(ws, "package.json"),
    JSON.stringify({ name: "root", version: "1.0.0", private: true }),
  );
  await writeFile(
    join(ws, "pnpm-workspace.yaml"),
    "packages:\n  - packages/*\n",
  );
  await writeFile(
    join(ws, "packages/alpha/package.json"),
    JSON.stringify({
      name: "@fixture/alpha",
      version: "1.0.0",
      peerDependencies: { host: "^1" },
    }),
  );
  await writeFile(
    join(ws, "pnpm-lock.yaml"),
    'lockfileVersion: "9.0"\nimporters:\n  ".": {}\n  packages/alpha: {}\npackages: {}\nsnapshots: {}\n',
  );
  const wsReport = await scanProject(ws, target);
  expect(
    wsReport.coverage.limitations.some(
      (l) => l.code === "pnpm-workspace-manifest-lock-mismatch",
    ),
  ).toBe(false);
  expect(wsReport.modules?.[0]?.coverage).toBe("pnpm-lockfile-partial");
});

it("#12: Yarn Berry workspace optionalDependencies match dependenciesMeta.optional", async () => {
  const root = await tmpProject();
  await mkdir(join(root, "packages/alpha"), { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "workspace-root",
      version: "1.0.0",
      private: true,
      workspaces: ["packages/alpha"],
    }),
  );
  await writeFile(
    join(root, "packages/alpha/package.json"),
    JSON.stringify({
      name: "@fixture/alpha",
      version: "1.0.0",
      optionalDependencies: { native: "^1" },
    }),
  );
  await writeFile(
    join(root, "yarn.lock"),
    `__metadata:
  version: 8
  cacheKey: fixture

"@fixture/alpha@workspace:packages/alpha":
  version: 0.0.0-use.local
  resolution: "@fixture/alpha@workspace:packages/alpha"
  dependencies:
    native: "npm:^1"
  dependenciesMeta:
    native:
      optional: true
  linkType: soft

"native@npm:^1":
  version: 1.0.0
  resolution: "native@npm:1.0.0"
  linkType: hard
`,
  );
  const report = await scanProject(root, target);
  expect(
    report.coverage.limitations.some(
      (l) => l.code === "yarn-berry-workspace-manifest-lock-mismatch",
    ),
  ).toBe(false);
  expect(report.modules?.[0]?.coverage).toBe("yarn-berry-lockfile-partial");
  expect(report.modules?.[0]?.dependencyGraph.edges[0]).toMatchObject({
    name: "native",
    section: "optionalDependencies",
    resolution: "locked",
  });
});

it("#13: Yarn workspace marks file:/patch:/portal: protocols unsupported instead of missing", async () => {
  const root = await tmpProject();
  await mkdir(join(root, "packages/alpha"), { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "workspace-root",
      version: "1.0.0",
      private: true,
      workspaces: ["packages/*"],
    }),
  );
  await writeFile(
    join(root, "packages/alpha/package.json"),
    JSON.stringify({
      name: "@fixture/alpha",
      version: "1.0.0",
      dependencies: { external: "^1", "local-lib": "file:../local-lib" },
    }),
  );
  await writeFile(
    join(root, "yarn.lock"),
    `# yarn lockfile v1\n\nexternal@^1:\n  version "1.0.0"\n`,
  );
  const report = await scanProject(root, target);
  const mod = report.modules?.[0];
  expect(
    mod?.dependencyGraph.edges.find((e) => e.name === "external")?.resolution,
  ).toBe("locked");
  expect(
    mod?.dependencyGraph.edges.find((e) => e.name === "local-lib"),
  ).toMatchObject({
    specifier: "[local-reference]",
    resolution: "unsupported",
  });
  expect(
    report.coverage.limitations.some(
      (l) => l.code === "dependency-edge-missing",
    ),
  ).toBe(false);
});

it("#14: Yarn Berry workspace manifest with npm: prefix matches normalized lock side", async () => {
  const root = await tmpProject();
  await mkdir(join(root, "packages/alpha"), { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "workspace-root",
      version: "1.0.0",
      private: true,
      workspaces: ["packages/alpha"],
    }),
  );
  await writeFile(
    join(root, "packages/alpha/package.json"),
    JSON.stringify({
      name: "@fixture/alpha",
      version: "1.0.0",
      dependencies: { external: "npm:^1", alias: "npm:real-pkg@^2" },
    }),
  );
  await writeFile(
    join(root, "yarn.lock"),
    `__metadata:
  version: 8
  cacheKey: fixture

"@fixture/alpha@workspace:packages/alpha":
  version: 0.0.0-use.local
  resolution: "@fixture/alpha@workspace:packages/alpha"
  dependencies:
    external: "npm:^1"
    alias: "npm:real-pkg@^2"
  linkType: soft

"external@npm:^1":
  version: 1.0.0
  resolution: "external@npm:1.0.0"
  linkType: hard

"alias@npm:real-pkg@^2":
  version: 2.0.0
  resolution: "real-pkg@npm:2.0.0"
  linkType: hard
`,
  );
  const report = await scanProject(root, target);
  expect(
    report.coverage.limitations.some(
      (l) => l.code === "yarn-berry-workspace-manifest-lock-mismatch",
    ),
  ).toBe(false);
  expect(report.modules?.[0]?.coverage).toBe("yarn-berry-lockfile-partial");
  expect(report.modules?.[0]?.dependencyGraph.edges).toHaveLength(2);
});

it("#16: CJS module.exports.<member> / exports.<member> overwritten with non-module value invalidates binding", () => {
  const case1 = analyzeSource(
    `const fs = require("fs");\nmodule.exports.readFileSync = fs.readFileSync;\nmodule.exports.readFileSync = () => "local";\nmodule.exports.readFileSync("foo");`,
    "a.js",
  );
  expect(case1.apiUsages).toEqual([]);

  const case2 = analyzeSource(
    `const fs = require("fs");\nmodule.exports = fs;\nexports.foo = () => {};\nmodule.exports.foo("x");`,
    "b.js",
  );
  expect(case2.apiUsages).toEqual([]);

  // Object literal export followed by non-module root overwrite must invalidate member bindings.
  const case3 = analyzeSource(
    `const fs = require("fs");\nmodule.exports = { readFileSync: fs.readFileSync };\nmodule.exports = () => "local";\nmodule.exports.readFileSync("foo");`,
    "c.js",
  );
  expect(case3.apiUsages).toEqual([]);
});

it("#17: knowledge selector rejects empty || semver branches", () => {
  const raw = JSON.parse(
    readFileSync(
      "fixtures/developer/legacy-data/curated-provenance-snapshot.json",
      "utf8",
    ),
  ) as {
    records: {
      source: { versionRange: string };
      profile: { releaseRange: string };
    }[];
  };
  for (const bad of ["^4.17.0 ||", "^4.17.0 ||  || ^5.0.0", "|| ^4.17.0"]) {
    const mutated = structuredClone(raw);
    mutated.records[0]!.source.versionRange = bad;
    expect(() => importKnowledge(JSON.stringify(mutated))).toThrow(
      "Invalid knowledge metadata.",
    );
  }
});

it("#18: npmGraph flags npm: alias node.name conflict as mismatch", () => {
  const lock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      "": { dependencies: { "my-lodash": "npm:lodash@^4.17.0" } },
      "node_modules/my-lodash": { name: "evil-pkg", version: "4.17.21" },
    },
  });
  const result = npmGraph(lock, "package-lock.json", [
    {
      name: "my-lodash",
      specifier: "npm:lodash@^4.17.0",
      section: "dependencies",
      status: "unknown",
    },
  ]);
  expect(result.graph.edges[0]?.resolution).toBe("mismatch");
});

it("#19: pnpmGraph and pnpmImporterGraph flag npm: alias node.name conflict as mismatch", () => {
  const lock = `lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      my-lodash:
        specifier: npm:lodash@^4.17.0
        version: evil-pkg@4.17.21
packages:
  evil-pkg@4.17.21: {}
snapshots:
  evil-pkg@4.17.21: {}
`;
  const declared = [
    {
      name: "my-lodash",
      specifier: "npm:lodash@^4.17.0",
      section: "dependencies" as const,
      status: "unknown" as const,
    },
  ];
  const pg = pnpmGraph(lock, declared);
  expect(pg.graph.edges[0]?.resolution).toBe("mismatch");
  const ig = pnpmImporterGraph(pg.graph, pg.importers[0]!, declared);
  expect(ig.edges[0]?.resolution).toBe("mismatch");
});

it("#20: registryRangeStatus rejects empty || semver branches", () => {
  expect(registryRangeStatus("^1.0.0 ||  || ^2.0.0", "99.0.0")).toBe(
    "unchecked",
  );
  expect(registryRangeStatus("npm:lodash@^1.0.0||", "99.0.0")).toBe(
    "unchecked",
  );
});

it("#21: pnpmGraph ignores overridden dependencies entry when optionalDependencies shares the name", () => {
  const lock = `lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      fsevents:
        specifier: ^1.0.0
        version: 1.2.13
    optionalDependencies:
      fsevents:
        specifier: ^2.0.0
        version: 2.3.3
packages:
  fsevents@2.3.3: {}
snapshots:
  fsevents@2.3.3: {}
`;
  const declared = [
    {
      name: "fsevents",
      specifier: "^1.0.0",
      section: "dependencies" as const,
      status: "unknown" as const,
    },
    {
      name: "fsevents",
      specifier: "^2.0.0",
      section: "optionalDependencies" as const,
      status: "unknown" as const,
    },
  ];
  const pg = pnpmGraph(lock, declared);
  expect(
    pg.limitations.some((l) => l.code === "manifest-lockfile-mismatch"),
  ).toBe(false);
});

it("#22: npm workspace projectGraph does not leak transitive workspace devDependencies", async () => {
  const root = await tmpProject();
  await mkdir(join(root, "packages/alpha"), { recursive: true });
  await mkdir(join(root, "packages/beta"), { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "root",
      version: "1.0.0",
      private: true,
      workspaces: ["packages/*"],
    }),
  );
  await writeFile(
    join(root, "packages/alpha/package.json"),
    JSON.stringify({
      name: "alpha",
      version: "1.0.0",
      dependencies: { beta: "1.0.0" },
    }),
  );
  await writeFile(
    join(root, "packages/beta/package.json"),
    JSON.stringify({
      name: "beta",
      version: "1.0.0",
      devDependencies: { vitest: "^1.0.0" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      lockfileVersion: 3,
      packages: {
        "": { name: "root", version: "1.0.0", workspaces: ["packages/*"] },
        "packages/alpha": {
          name: "alpha",
          version: "1.0.0",
          dependencies: { beta: "1.0.0" },
        },
        "packages/beta": {
          name: "beta",
          version: "1.0.0",
          devDependencies: { vitest: "^1.0.0" },
        },
        "node_modules/alpha": { resolved: "packages/alpha", link: true },
        "node_modules/beta": { resolved: "packages/beta", link: true },
        "node_modules/vitest": { version: "1.6.0" },
      },
    }),
  );
  const report = await scanProject(root, target);
  const alpha = report.modules?.find((m) => m.path === "packages/alpha");
  expect(alpha?.dependencyGraph.edges.some((e) => e.name === "vitest")).toBe(
    false,
  );
});

it("#24: npmGraph marks URL/git/tarball non-registry dependencies unsupported", () => {
  const lock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      "": { dependencies: { remote: "https://example.invalid/pkg.tgz" } },
      "node_modules/remote": {
        version: "1.0.0",
        resolved: "https://example.invalid/pkg.tgz",
      },
    },
  });
  const result = npmGraph(lock, "package-lock.json", [
    {
      name: "remote",
      specifier: "https://example.invalid/pkg.tgz",
      section: "dependencies",
      status: "unknown",
    },
  ]);
  expect(result.graph.edges[0]).toMatchObject({
    specifier: "[redacted-url]",
    resolution: "unsupported",
  });

  // Tag specifier backed by non-registry resolved tarball URL must also be unsupported.
  const tagLock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      "": { dependencies: { remote: "latest" } },
      "node_modules/remote": {
        version: "1.0.0",
        resolved: "https://example.invalid/pkg.tgz",
      },
    },
  });
  const tagResult = npmGraph(tagLock, "package-lock.json", [
    {
      name: "remote",
      specifier: "latest",
      section: "dependencies",
      status: "unknown",
    },
  ]);
  expect(tagResult.graph.edges[0]?.resolution).toBe("unsupported");

  // Standard npm registry resolved URL remains locked.
  const registryLock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      "": { dependencies: { lodash: "^4.17.0" } },
      "node_modules/lodash": {
        version: "4.17.21",
        resolved: "https://registry.npmjs.org/lodash/-/lodash-4.17.21.tgz",
      },
    },
  });
  const registryResult = npmGraph(registryLock, "package-lock.json", [
    {
      name: "lodash",
      specifier: "^4.17.0",
      section: "dependencies",
      status: "unknown",
    },
  ]);
  expect(registryResult.graph.edges[0]?.resolution).toBe("locked");

  // pnpmGraph also rejects non-registry protocols like patch: or https: even when version parses.
  const pnpmNonReg = `lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      patched:
        specifier: patch:foo@1.0.0
        version: 1.0.0
packages:
  patched@1.0.0: {}
snapshots:
  patched@1.0.0: {}
`;
  const pnpmRes = pnpmGraph(pnpmNonReg, [
    {
      name: "patched",
      specifier: "patch:foo@1.0.0",
      section: "dependencies",
      status: "unknown",
    },
  ]);
  expect(pnpmRes.graph.edges[0]?.resolution).toBe("unsupported");
});

it("#25: publicSpecifier redacts relative and home paths", () => {
  expect(publicSpecifier("../private-secret/lib")).toBe("[local-reference]");
  expect(publicSpecifier("./local-pkg")).toBe("[local-reference]");
  expect(publicSpecifier("~/secret-pkg")).toBe("[local-reference]");
  expect(publicSpecifier("..\\private-secret\\lib")).toBe("[local-reference]");
  expect(publicSpecifier(".\\local-pkg")).toBe("[local-reference]");
  expect(publicSpecifier("~\\secret-pkg")).toBe("[local-reference]");
});

it("#12 negative: Yarn Berry workspace rejects malformed dependenciesMeta.optional", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "root", version: "1.0.0", private: true }),
  );
  await writeFile(
    join(root, "yarn.lock"),
    `__metadata:
  version: 8
  cacheKey: fixture

"root@workspace:.":
  version: 0.0.0-use.local
  resolution: "root@workspace:."
  dependenciesMeta:
    native:
      optional: "yes"
  linkType: soft
`,
  );
  await expect(scanProject(root, target)).rejects.toThrow(
    "invalid optional dependency metadata",
  );
});

it("#26: pnpm-workspace.yaml without lockfile or packageManager is still detected as pnpm workspace", async () => {
  const root = await tmpProject();
  await mkdir(join(root, "packages/alpha"), { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "root", private: true }),
  );
  await writeFile(
    join(root, "pnpm-workspace.yaml"),
    "packages:\n  - packages/*\n",
  );
  await writeFile(
    join(root, "packages/alpha/package.json"),
    JSON.stringify({
      name: "@fixture/alpha",
      version: "1.0.0",
      dependencies: { external: "^1" },
    }),
  );
  const report = await scanProject(root, target);
  expect(
    report.modules?.map((m) => ({ path: m.path, coverage: m.coverage })),
  ).toEqual([{ path: "packages/alpha", coverage: "declarations-only" }]);
  expect(
    report.coverage.limitations.some(
      (l) => l.code === "pnpm-workspace-lock-not-parsed",
    ),
  ).toBe(true);
});

it("#27: body var fetch does not shadow global fetch in default parameter initializer", () => {
  const result = analyzeSource(
    `function run(value = fetch("local")) {\n  var fetch = () => 0;\n  return value;\n}\nrun();`,
    "index.js",
  );
  expect(result.apiUsages).toEqual([
    {
      module: "globalThis",
      path: ["fetch"],
      kind: "call",
      optional: false,
      location: { path: "index.js", line: 1, column: 22 },
    },
  ]);
});

it("CLI assess and scan --assess auto-load bundled rules and knowledge without explicit snapshot flags", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "bundled-assess-demo",
      dependencies: { axios: "1.21.1" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "bundled-assess-demo",
      lockfileVersion: 3,
      packages: {
        "": { name: "bundled-assess-demo", dependencies: { axios: "1.21.1" } },
        "node_modules/axios": { version: "1.21.1" },
      },
    }),
  );
  await writeFile(
    join(root, "index.ts"),
    "import fs from 'node:fs';\nfs.readFileSync('a.txt');\n",
  );

  for (const args of [
    ["apps/cli/dist/index.js", "assess", root],
    ["apps/cli/dist/index.js", "scan", root, "--assess"],
  ]) {
    const out = execFileSync(
      process.execPath,
      [
        ...args,
        "--runtime",
        "arkts",
        "--release",
        "6.0.0",
        "--api-level",
        "20",
      ],
      { encoding: "utf8" },
    );
    const parsed = JSON.parse(out);
    expect(parsed.snapshots.rules).not.toBe("none");
    expect(parsed.snapshots.knowledge).not.toBe("none");
    expect(parsed.summary.apis.incompatible).toBeGreaterThanOrEqual(1);
    expect(parsed.summary.dependencies.recommendedSubstitutes).toBe(1);
  }
});

it("surfaces candidate OHPM target hints in recommendedAction when a candidate record has a target", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "candidate-hint-demo",
      dependencies: { "@iabtechlabtcf/core": "1.5.21" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "candidate-hint-demo",
      lockfileVersion: 3,
      packages: {
        "": {
          name: "candidate-hint-demo",
          dependencies: { "@iabtechlabtcf/core": "1.5.21" },
        },
        "node_modules/@iabtechlabtcf/core": { version: "1.5.21" },
      },
    }),
  );
  const scan = await scanProject(root, target);
  const store = await loadKnowledgeStore(
    "data/knowledge/package-compatibility.json",
    "2026-12-22T12:40:00Z",
  );
  const report = assessReport(scan, {
    knowledge: store,
    asOf: "2026-12-22T12:40:00Z",
  });
  expect(report.dependencies[0]?.classification).toBe("unknown");
  expect(report.dependencies[0]?.recommendedAction).toContain(
    "@ohos/ohos_iabtcf",
  );
});

it("scans a 2 MiB source file within the raised 4 MiB per-file limit", async () => {
  const root = await tmpProject();
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "big" }));
  await writeFile(
    join(root, "large.ts"),
    "import fs from 'node:fs';\nfs.readFileSync('a.txt');\n" +
      " ".repeat(2 * 1024 * 1024),
  );
  const report = await scanProject(root, target);
  expect(report.findings.some((f) => f.location?.path === "large.ts")).toBe(
    true,
  );
});

it("supports --lang zh-CN across scan, assess, and summarize Markdown outputs", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "zh-demo", dependencies: { axios: "1.21.1" } }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "zh-demo",
      lockfileVersion: 3,
      packages: {
        "": { name: "zh-demo", dependencies: { axios: "1.21.1" } },
        "node_modules/axios": { version: "1.21.1" },
      },
    }),
  );
  await writeFile(
    join(root, "index.ts"),
    "import fs from 'node:fs';\nfs.readFileSync('a.txt');\n",
  );

  const scanMd = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
      "--format",
      "markdown",
      "--lang",
      "zh-CN",
    ],
    { encoding: "utf8" },
  );
  expect(scanMd).toContain("# ArkCompat 扫描报告");

  const assessMd = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "assess",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
      "--format",
      "markdown",
      "--lang",
      "zh-CN",
    ],
    { encoding: "utf8" },
  );
  expect(assessMd).toContain("# ArkCompat 兼容性评估报告");
  expect(assessMd).toContain("## 依赖兼容性评估");

  const assessSummaryMd = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "assess",
      root,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
      "--format",
      "summary",
      "--lang",
      "zh-CN",
    ],
    { encoding: "utf8" },
  );
  expect(assessSummaryMd).toContain("# ArkCompat 评估摘要");

  // Exercise empty + populated zh-CN branches in reports.ts & summary.ts
  const emptyRoot = await tmpProject();
  await writeFile(
    join(emptyRoot, "package.json"),
    JSON.stringify({ name: "empty" }),
  );
  const emptyScan = await scanProject(emptyRoot, target);
  const emptyAssess = assessReport(emptyScan);
  expect(formatReport(emptyScan, "markdown", "zh-CN")).toContain(
    "未发现清单条目",
  );
  expect(formatAssessmentReport(emptyAssess, "markdown", "zh-CN")).toContain(
    "未发现声明的依赖",
  );
  expect(
    formatReportSummary(buildScanSummary(emptyScan), "markdown", "zh-CN"),
  ).toContain("未记录清单发现条目");
  expect(
    formatReportSummary(
      buildAssessmentSummary(emptyAssess),
      "markdown",
      "zh-CN",
    ),
  ).toContain("# ArkCompat 评估摘要");

  const fullScan = await scanProject(root, target);
  expect(
    formatReportSummary(buildScanSummary(fullScan), "markdown", "zh-CN"),
  ).toContain("## 按规则统计发现");
});

it("#34 gives each module graphFor() call an independent 20000 edge budget on unified OHPM lockfiles", () => {
  const pkgCount = 95;
  const packages: Record<string, unknown> = {};
  const specifiers: Record<string, string> = {};
  for (let i = 0; i < pkgCount; i++) {
    const name = `pkg-${i}`;
    specifiers[`${name}@1.0.0`] = `${name}@1.0.0`;
    const deps: Record<string, string> = {};
    for (let j = 0; j < pkgCount; j++) deps[`pkg-${j}`] = "1.0.0";
    packages[`${name}@1.0.0`] = {
      name,
      version: "1.0.0",
      registryType: "ohpm",
      dependencies: deps,
    };
  }
  const lockText = JSON.stringify({
    lockfileVersion: 3,
    meta: { enableUnifiedLockfile: true },
    specifiers,
    packages,
  });
  const lock = readOhpmLock(lockText, true);
  const rootDeclared = [
    {
      name: "pkg-0",
      specifier: "1.0.0",
      section: "dependencies" as const,
      status: "unknown" as const,
    },
  ];
  const g1 = lock.graphFor(rootDeclared, ".");
  const g2 = lock.graphFor(rootDeclared, "mod1");
  const g3 = lock.graphFor(rootDeclared, "mod2");
  expect(g1.graph.edges.length).toBeGreaterThan(8000);
  expect(g2.graph.edges.length).toBe(g1.graph.edges.length);
  expect(g3.graph.edges.length).toBe(g1.graph.edges.length);
});

it("#35 accepts npm: dist-tag aliases when identity matches and still rejects tarball or mismatched aliases", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "npm-alias-dist-tag",
      dependencies: {
        myday: "npm:dayjs@latest",
        badtar: "npm:dayjs@archive.tgz",
        mismatch: "npm:other@latest",
      },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "npm-alias-dist-tag",
      lockfileVersion: 3,
      packages: {
        "": {
          name: "npm-alias-dist-tag",
          dependencies: {
            myday: "npm:dayjs@latest",
            badtar: "npm:dayjs@archive.tgz",
            mismatch: "npm:other@latest",
          },
        },
        "node_modules/myday": { name: "dayjs", version: "1.11.23" },
        "node_modules/badtar": { name: "dayjs", version: "1.11.23" },
        "node_modules/mismatch": { name: "dayjs", version: "1.11.23" },
      },
    }),
  );
  const scan = await scanProject(root, target);
  const queries: string[] = [];
  const assessed = assessReport(scan, {
    asOf: "2026-12-23T00:00:00Z",
    knowledge: {
      query(q) {
        queries.push(q.package);
        return {
          status: "unknown",
          snapshotId: "mock-snap",
          contentHash: "a".repeat(64),
          totalRecords: 0,
          consideredRecords: 0,
          matches: [],
          excluded: [],
          limitation: "mock",
        };
      },
    },
  });
  expect(queries).toEqual(["dayjs"]);
  expect(
    assessed.dependencies.find((d) => d.name === "badtar")
      ?.excludedRecordReasons[0]?.reasons,
  ).toContain("package-identity-conflict");
  expect(
    assessed.dependencies.find((d) => d.name === "mismatch")
      ?.excludedRecordReasons[0]?.reasons,
  ).toContain("package-identity-conflict");
});

it("#36 filters transitive dependency predictions by item.section", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "transitive-section",
      devDependencies: { parent: "1.0.0" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "transitive-section",
      lockfileVersion: 3,
      packages: {
        "": {
          name: "transitive-section",
          devDependencies: { parent: "1.0.0" },
        },
        "node_modules/parent": {
          version: "1.0.0",
          dependencies: { child: "2.0.0" },
        },
        "node_modules/child": { version: "2.0.0" },
      },
    }),
  );
  const cases = JSON.stringify({
    schemaVersion: "0.1.0",
    datasetId: "transitive-section-check",
    target,
    cases: [
      {
        id: "wrong-section",
        kind: "transitive",
        name: "child",
        section: "dependencies",
        resolvedVersion: "2.0.0",
      },
      {
        id: "right-section",
        kind: "transitive",
        name: "child",
        section: "devDependencies",
        resolvedVersion: "2.0.0",
      },
      {
        id: "any-section",
        kind: "transitive",
        name: "child",
        resolvedVersion: "2.0.0",
      },
    ],
  });
  const result = await predictDependencyGraph(root, cases);
  // parent -> child is declared under parent.dependencies, not devDependencies
  expect(result.predictions).toEqual([
    { id: "wrong-section", actual: "positive" },
    { id: "right-section", actual: "negative" },
    { id: "any-section", actual: "positive" },
  ]);
});

it("#37/#39/#40 render excludedRecordReasons alongside replacements, show API severity/rationale, and explain unsupported reviewed records", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "report-fields",
      dependencies: { axios: "1.21.1", oddpkg: "1.0.0" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "report-fields",
      lockfileVersion: 3,
      packages: {
        "": {
          name: "report-fields",
          dependencies: { axios: "1.21.1", oddpkg: "1.0.0" },
        },
        "node_modules/axios": { version: "1.21.1" },
        "node_modules/oddpkg": { version: "1.0.0" },
      },
    }),
  );
  await writeFile(
    join(root, "index.ts"),
    'import mod from "demo-mod";\nmod.bad();\n',
  );
  const scan = await scanProject(root, target);
  const rulesText = JSON.stringify({
    schemaVersion: "0.2.0",
    snapshotId: "test-v2-rules",
    generatedAt: "2026-12-23T00:00:00Z",
    rules: [
      {
        id: "r.demo.bad",
        selector: {
          module: "demo-mod",
          path: ["default", "bad"],
          kind: "call",
          pathMatch: "exact",
        },
        profile: {
          releaseRange: ">=6.0.0",
          runtime: "arkts",
          minApiLevel: 20,
        },
        classification: "incompatible",
        severity: "critical",
        priority: 100,
        rationale: "DEPRECATED_API_TEST",
        recommendedAction: "USE_ALT_TEST",
        source: {
          url: "https://example.com/rule",
          revision: "rev1",
        },
      },
    ],
  });
  const assessed = assessReport(scan, {
    rulesText,
    asOf: "2026-12-23T00:00:00Z",
    knowledge: {
      query(q) {
        if (q.package === "axios") {
          return {
            status: "unknown",
            snapshotId: "mock-snap",
            contentHash: "b".repeat(64),
            totalRecords: 2,
            consideredRecords: 2,
            matches: [
              {
                id: "rec-axios-reviewed",
                source: { name: "axios", versionRange: ">=1.0.0 <2.0.0" },
                target: {
                  registry: "ohpm",
                  name: "@ohos/axios",
                  versionRange: "^2.2.15",
                },
                availability: "ohpm-release",
                relation: "partial",
                features: { included: ["get"], excluded: ["cancelToken"] },
                profile: {
                  os: "HarmonyOS",
                  releaseRange: ">=6.0.0",
                  runtime: "arkts",
                  apiLevel: 20,
                },
                provenance: [
                  {
                    url: "https://example.com/axios",
                    sourceVersion: "2.2.15",
                    retrievedAt: "2026-12-23T00:00:00Z",
                    license: "MIT",
                  },
                ],
                review: {
                  state: "reviewed",
                  reviewer: "huqi",
                  reviewedAt: "2026-12-23T00:00:00Z",
                },
                validUntil: "2027-12-23T00:00:00Z",
              },
            ],
            excluded: [
              {
                id: "rec-axios-old",
                reasons: ["not-reviewed", "source-version-mismatch"],
              },
            ],
            limitation: "mock",
          };
        }
        return {
          status: "unknown",
          snapshotId: "mock-snap",
          contentHash: "b".repeat(64),
          totalRecords: 1,
          consideredRecords: 1,
          matches: [
            {
              id: "rec-odd-reviewed",
              source: { name: "oddpkg", versionRange: ">=1.0.0" },
              target: null,
              availability: "unknown",
              relation: "none",
              features: { included: [], excluded: [] },
              profile: {
                os: "HarmonyOS",
                releaseRange: ">=6.0.0",
                runtime: "arkts",
                apiLevel: 20,
              },
              provenance: [
                {
                  url: "https://example.com/odd",
                  sourceVersion: "1.0.0",
                  retrievedAt: "2026-12-23T00:00:00Z",
                  license: "MIT",
                },
              ],
              review: {
                state: "reviewed",
                reviewer: "huqi",
                reviewedAt: "2026-12-23T00:00:00Z",
              },
              validUntil: "2027-12-23T00:00:00Z",
            },
          ],
          excluded: [],
          limitation: "mock",
        };
      },
    },
  });

  // #40: unsupported reviewed record must populate excludedRecordReasons
  const odd = assessed.dependencies.find((d) => d.name === "oddpkg");
  expect(odd?.excludedRecordReasons).toEqual([
    {
      id: "rec-odd-reviewed",
      reasons: ["unsupported-availability-or-relation:unknown/none"],
    },
  ]);

  // #37 & #39: Markdown preserves excludedRecordReasons with replacement + API severity/rationale
  const md = formatAssessmentReport(assessed, "markdown");
  expect(md).toContain("cancelToken");
  expect(md).toContain(
    "rec\\-axios\\-old: not\\-reviewed/source\\-version\\-mismatch",
  );
  expect(md).toContain("| Severity |");
  expect(md).toContain("| Rationale |");
  expect(md).toContain("critical");
  expect(md).toContain("DEPRECATED\\_API\\_TEST");

  const mdZh = formatAssessmentReport(assessed, "markdown", "zh-CN");
  expect(mdZh).toContain("| 严重度 |");
  expect(mdZh).toContain("| 判定理由 |");
  expect(mdZh).toContain(
    "rec\\-axios\\-old: not\\-reviewed/source\\-version\\-mismatch",
  );
});

it("classifies node:test built-in calls and labels workspace:^ deps as workspace-protocol", async () => {
  const root = await tmpProject();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "eval-gap-regressions",
      private: true,
      workspaces: ["packages/*"],
      dependencies: {
        lodash: "4.17.21",
        pako: "2.1.0",
        debug: "4.4.3",
      },
    }),
  );
  await mkdir(join(root, "packages", "a"), { recursive: true });
  await mkdir(join(root, "packages", "b"), { recursive: true });
  await writeFile(
    join(root, "packages", "a", "package.json"),
    JSON.stringify({ name: "@demo/a", version: "1.0.0" }),
  );
  await writeFile(
    join(root, "packages", "b", "package.json"),
    JSON.stringify({
      name: "@demo/b",
      version: "1.0.0",
      dependencies: { "@demo/a": "workspace:^" },
    }),
  );
  await writeFile(
    join(root, "pnpm-workspace.yaml"),
    "packages:\n  - packages/*\n",
  );
  await writeFile(
    join(root, "pnpm-lock.yaml"),
    [
      "lockfileVersion: '9.0'",
      "importers:",
      "  .:",
      "    dependencies:",
      "      lodash:",
      "        specifier: 4.17.21",
      "        version: 4.17.21",
      "      pako:",
      "        specifier: 2.1.0",
      "        version: 2.1.0",
      "      debug:",
      "        specifier: 4.4.3",
      "        version: 4.4.3",
      "  packages/a: {}",
      "  packages/b:",
      "    dependencies:",
      "      '@demo/a':",
      "        specifier: workspace:^",
      "        version: link:../a",
      "packages:",
      "  lodash@4.17.21: {}",
      "  pako@2.1.0: {}",
      "  debug@4.4.3: {}",
      "snapshots:",
      "  lodash@4.17.21: {}",
      "  pako@2.1.0: {}",
      "  debug@4.4.3: {}",
      "",
    ].join("\n"),
  );
  await writeFile(
    join(root, "test.mjs"),
    'import { describe, it } from "node:test";\ndescribe("t", () => it("ok", () => {}));\n',
  );
  const scan = await scanProject(root, target);
  const rulesText = readFileSync("data/rules/harmonyos-api-rules.json", "utf8");
  const knowledgePath = "data/knowledge/package-compatibility.json";
  const snapshotAsOf = (
    JSON.parse(readFileSync(knowledgePath, "utf8")) as { generatedAt: string }
  ).generatedAt;
  const store = await loadKnowledgeStore(knowledgePath, snapshotAsOf);
  const assessed = assessReport(scan, {
    rulesText,
    knowledge: store,
    asOf: snapshotAsOf,
  });
  expect(
    assessed.dependencies.find((d) => d.name === "lodash")?.classification,
  ).toBe("recommended-substitute");
  expect(
    assessed.dependencies.find((d) => d.name === "pako")?.classification,
  ).toBe("recommended-substitute");
  expect(
    assessed.dependencies.find((d) => d.name === "debug")?.classification,
  ).toBe("recommended-substitute");
  expect(
    assessed.dependencies.find((d) => d.name === "@demo/a")
      ?.excludedRecordReasons[0]?.reasons,
  ).toEqual(["workspace-protocol"]);
  expect(
    assessed.apiAssessments.filter((a) => a.module === "node:test").length,
  ).toBeGreaterThan(0);
  expect(
    assessed.apiAssessments
      .filter((a) => a.module === "node:test")
      .every((a) => a.status === "incompatible"),
  ).toBe(true);
});
