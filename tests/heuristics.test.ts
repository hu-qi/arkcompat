import { readFile } from "node:fs/promises";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ajv } from "ajv";
import { afterEach, expect, it } from "vitest";
import {
  assessReport,
  buildAdvisoryTriage,
  collectTsconfigAliasPatterns,
  matchesTsconfigAlias,
  normalizePackageRoot,
  scanProject,
} from "@arkcompat/core";
import type {
  DependencyAssessment,
  ScanReport,
  TargetProfile,
} from "@arkcompat/contracts";
import { loadKnowledgeStore } from "../packages/knowledge/src/index.js";

const target: TargetProfile = {
  os: "HarmonyOS",
  release: "6.0.0",
  runtime: "arkts",
  apiLevel: 20,
};
const assessmentSchema = JSON.parse(
  await readFile("packages/contracts/assessment-report.schema.json", "utf8"),
) as object;
const validateAssessment = new Ajv({ allErrors: true }).compile(
  assessmentSchema,
);
const roots: string[] = [];

async function makeTempDir(prefix = "arkcompat-heuristics-") {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  roots.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

function emptyScan(overrides: Partial<ScanReport> = {}): ScanReport {
  return {
    schemaVersion: "0.12.0",
    scannerVersion: "0.2.2",
    target,
    snapshots: { rules: "none", knowledge: "none" },
    dependencies: [],
    dependencyGraph: {
      source: "package-lock.json",
      lockfileVersion: 3,
      nodes: [],
      edges: [],
    },
    modules: [],
    references: [],
    apiUsages: [],
    findings: [],
    coverage: {
      dependencyGraph: "npm-lockfile-partial",
      sourceFiles: 0,
      compatibility: "not-evaluated",
      limitations: [],
    },
    ...overrides,
  };
}

function unknownDep(
  name: string,
  section: DependencyAssessment["section"] = "dependencies",
  specifier = "^1.0.0",
  modulePath = ".",
): DependencyAssessment {
  return {
    modulePath,
    name,
    section,
    specifier,
    resolvedVersion: "1.0.0",
    availability: "unknown",
    classification: "unknown",
    replacement: null,
    excludedRecordReasons: [],
    location: null,
    recommendedAction: "review",
  };
}

it("normalizes npm package roots while preserving built-ins and HarmonyOS namespaces", () => {
  expect(normalizePackageRoot("node:fs")).toBe("node:fs");
  expect(normalizePackageRoot("bun:sqlite")).toBe("bun:sqlite");
  expect(normalizePackageRoot("deno:core")).toBe("deno:core");
  expect(normalizePackageRoot("@kit.ArkUI")).toBe("@kit.ArkUI");
  expect(normalizePackageRoot("@ohos.net.http")).toBe("@ohos.net.http");
  expect(normalizePackageRoot("@arkts.lang")).toBe("@arkts.lang");
  expect(normalizePackageRoot("@hms.core.map")).toBe("@hms.core.map");
  expect(normalizePackageRoot("@system.router")).toBe("@system.router");
  expect(normalizePackageRoot("@scope/pkg/sub/path")).toBe("@scope/pkg");
  expect(normalizePackageRoot("@scope")).toBe("@scope");
  expect(normalizePackageRoot("lodash/debounce")).toBe("lodash");
  expect(normalizePackageRoot("axios")).toBe("axios");
});

it("propagates graph taint with shortest path, priority, cycle safety, depth cap, and missing-port seeds", () => {
  const nodes = [
    "app",
    "wrapper-native",
    "mid",
    "sharp",
    "priority-pkg",
    "eslint",
    "cyc-a",
    "cyc-b",
    "deep-0",
    "deep-1",
    "deep-2",
    "deep-3",
    "deep-4",
    "deep-5",
    "deep-6",
    "deep-7",
    "deep-8",
    "deep-9",
    "uses-missing-port",
    "reviewed-missing",
    "med-depth",
    "med-1",
    "med-2",
  ].map((name) => ({
    id: `${name}@1.0.0`,
    name,
    installName: name,
    version: "1.0.0",
    link: false,
  }));

  const edge = (from: string, to: string) => ({
    from: `${from}@1.0.0`,
    to: `${to}@1.0.0`,
    name: to,
    specifier: "1.0.0",
    section: "dependencies" as const,
    resolution: "locked" as const,
  });

  const scan = emptyScan({
    dependencyGraph: {
      source: "package-lock.json",
      lockfileVersion: 3,
      nodes,
      edges: [
        edge("wrapper-native", "mid"),
        edge("mid", "sharp"),
        // Priority: depth-1 dev-tooling vs depth-2 native-addon -> native-addon wins
        edge("priority-pkg", "eslint"),
        edge("priority-pkg", "mid"),
        // Cycle
        edge("cyc-a", "cyc-b"),
        edge("cyc-b", "cyc-a"),
        // Depth cap (9 hops > 8)
        edge("deep-0", "deep-1"),
        edge("deep-1", "deep-2"),
        edge("deep-2", "deep-3"),
        edge("deep-3", "deep-4"),
        edge("deep-4", "deep-5"),
        edge("deep-5", "deep-6"),
        edge("deep-6", "deep-7"),
        edge("deep-7", "deep-8"),
        edge("deep-8", "deep-9"),
        edge("deep-9", "sharp"),
        // Depth 3 -> medium confidence
        edge("med-depth", "med-1"),
        edge("med-1", "med-2"),
        edge("med-2", "sharp"),
        // Reviewed missing-port seed
        edge("uses-missing-port", "reviewed-missing"),
      ],
    },
  });

  const deps: DependencyAssessment[] = [
    unknownDep("wrapper-native"),
    unknownDep("priority-pkg"),
    unknownDep("cyc-a"),
    unknownDep("deep-0"),
    unknownDep("med-depth"),
    unknownDep("uses-missing-port"),
    {
      ...unknownDep("reviewed-missing"),
      availability: "missing-port",
      classification: "missing-port",
    },
  ];

  const triage = buildAdvisoryTriage({
    report: scan,
    dependencies: deps,
    apiAssessments: [],
  });
  const byName = new Map(triage.dependencies.map((d) => [d.name, d]));

  expect(byName.get("wrapper-native")).toMatchObject({
    tier: "graph-taint",
    category: "native-addon",
    confidence: "high",
    via: ["wrapper-native", "mid", "sharp"],
  });
  expect(byName.get("priority-pkg")).toMatchObject({
    tier: "graph-taint",
    category: "native-addon",
    via: ["priority-pkg", "mid", "sharp"],
  });
  expect(byName.get("med-depth")).toMatchObject({
    tier: "graph-taint",
    category: "native-addon",
    confidence: "medium",
    via: ["med-depth", "med-1", "med-2", "sharp"],
  });
  expect(byName.get("uses-missing-port")).toMatchObject({
    tier: "graph-taint",
    category: "node-server",
    via: ["uses-missing-port", "reviewed-missing"],
  });
  expect(byName.has("cyc-a")).toBe(false);
  expect(byName.has("deep-0")).toBe(false);
});

it("ignores @types/* taint seeds and preserves namespace categories for reviewed missing-port seeds", () => {
  const names = [
    "ts-lib",
    "@types/node",
    "awesome-chart-helper",
    "vue",
    "custom-missing-consumer",
    "custom-missing-port",
  ];
  const nodes = names.map((name) => ({
    id: `${name}@1.0.0`,
    name,
    installName: name,
    version: "1.0.0",
    link: false,
  }));
  const edge = (from: string, to: string) => ({
    from: `${from}@1.0.0`,
    to: `${to}@1.0.0`,
    name: to,
    specifier: "1.0.0",
    section: "dependencies" as const,
    resolution: "locked" as const,
  });
  const triage = buildAdvisoryTriage({
    report: emptyScan({
      dependencyGraph: {
        source: "package-lock.json",
        lockfileVersion: 3,
        nodes,
        edges: [
          edge("ts-lib", "@types/node"),
          edge("awesome-chart-helper", "vue"),
          edge("custom-missing-consumer", "custom-missing-port"),
        ],
      },
    }),
    dependencies: [
      unknownDep("ts-lib"),
      {
        ...unknownDep("@types/node"),
        availability: "missing-port",
        classification: "missing-port",
      },
      unknownDep("awesome-chart-helper"),
      {
        ...unknownDep("vue"),
        availability: "missing-port",
        classification: "missing-port",
      },
      unknownDep("custom-missing-consumer"),
      {
        ...unknownDep("custom-missing-port"),
        availability: "missing-port",
        classification: "missing-port",
      },
    ],
    apiAssessments: [],
  });
  const byName = new Map(triage.dependencies.map((d) => [d.name, d]));
  expect(byName.has("ts-lib")).toBe(false);
  expect(byName.get("awesome-chart-helper")).toMatchObject({
    tier: "graph-taint",
    category: "web-ui-framework",
    via: ["awesome-chart-helper", "vue"],
  });
  expect(byName.get("custom-missing-consumer")).toMatchObject({
    tier: "graph-taint",
    category: "node-server",
    via: ["custom-missing-consumer", "custom-missing-port"],
  });
});

it("reads offline node_modules manifests safely and rejects symlink escapes", async () => {
  const dir = await makeTempDir();
  const outside = await makeTempDir("arkcompat-outside-");
  const writePkg = async (
    name: string,
    pkg: object,
    extraFiles: Record<string, string> = {},
  ) => {
    const pkgDir = join(dir, "node_modules", ...name.split("/"));
    await mkdir(pkgDir, { recursive: true });
    await writeFile(join(pkgDir, "package.json"), JSON.stringify(pkg));
    for (const [rel, content] of Object.entries(extraFiles)) {
      await writeFile(join(pkgDir, rel), content);
    }
  };

  await writePkg("has-gyp", { name: "has-gyp", gypfile: true });
  await writePkg(
    "has-binding",
    { name: "has-binding" },
    { "binding.gyp": "{}" },
  );
  await writePkg("dep-addon-api", {
    name: "dep-addon-api",
    dependencies: { "node-addon-api": "^8.0.0" },
  });
  await writePkg("dep-node-proto", {
    name: "dep-node-proto",
    dependencies: { "node:crypto": "*" },
  });
  await writePkg("peer-electron", {
    name: "peer-electron",
    peerDependencies: { electron: "^30.0.0" },
  });
  await writePkg("peer-rn", {
    name: "peer-rn",
    peerDependencies: { "react-native": "*" },
  });
  await writePkg("peer-taro", {
    name: "peer-taro",
    peerDependencies: { "@tarojs/taro": "*" },
  });
  await writePkg("peer-vue", {
    name: "peer-vue",
    peerDependencies: { vue: "^3.0.0" },
  });
  await writePkg("peer-vite", {
    name: "peer-vite",
    peerDependencies: { vite: "^6.0.0" },
  });
  await writePkg(
    "zero-node-entry",
    { name: "zero-node-entry", main: "index.js" },
    { "index.js": "const fs = require('node:fs'); module.exports = fs;" },
  );
  await writePkg(
    "zero-dom-entry",
    { name: "zero-dom-entry", module: "index.mjs" },
    { "index.mjs": "export const w = () => window.location.href;" },
  );
  await writePkg(
    "zero-pure-entry",
    { name: "zero-pure-entry", main: "index.js" },
    { "index.js": "export const add = (a, b) => a + b;" },
  );
  await writePkg("zero-no-entry", { name: "zero-no-entry" });

  // Symlinked package.json and entry should be skipped.
  const outsideManifest = join(outside, "package.json");
  await writeFile(outsideManifest, JSON.stringify({ gypfile: true }));
  await mkdir(join(dir, "node_modules", "symlinked-pkg"), { recursive: true });
  await symlink(
    outsideManifest,
    join(dir, "node_modules", "symlinked-pkg", "package.json"),
  );
  const outsideEntry = join(outside, "index.js");
  await writeFile(outsideEntry, "require('node:fs');");
  await writePkg("symlinked-entry", {
    name: "symlinked-entry",
    main: "index.js",
  });
  await symlink(
    outsideEntry,
    join(dir, "node_modules", "symlinked-entry", "index.js"),
  );

  const names = [
    "has-gyp",
    "has-binding",
    "dep-addon-api",
    "dep-node-proto",
    "peer-electron",
    "peer-rn",
    "peer-taro",
    "peer-vue",
    "peer-vite",
    "zero-node-entry",
    "zero-dom-entry",
    "zero-pure-entry",
    "zero-no-entry",
    "symlinked-pkg",
    "symlinked-entry",
    "../escape",
  ];
  const triage = buildAdvisoryTriage({
    report: emptyScan(),
    dependencies: names.map((n) => unknownDep(n)),
    apiAssessments: [],
    projectDir: dir,
  });
  const map = new Map(triage.dependencies.map((d) => [d.name, d]));

  expect(map.get("has-gyp")).toMatchObject({
    tier: "manifest-static",
    category: "native-addon",
    confidence: "high",
  });
  expect(map.get("has-binding")).toMatchObject({
    tier: "manifest-static",
    category: "native-addon",
  });
  expect(map.get("dep-addon-api")).toMatchObject({
    tier: "manifest-static",
    category: "native-addon",
    via: ["dep-addon-api", "node-addon-api"],
  });
  expect(map.get("dep-node-proto")).toMatchObject({
    tier: "manifest-static",
    category: "node-builtin",
  });
  expect(map.get("peer-electron")?.category).toBe("desktop-electron");
  expect(map.get("peer-rn")?.category).toBe("rn-expo-bridge");
  expect(map.get("peer-taro")?.category).toBe("cross-platform-miniapp");
  expect(map.get("peer-vue")?.category).toBe("web-ui-framework");
  expect(map.get("peer-vite")?.category).toBe("dev-tooling");
  expect(map.get("zero-node-entry")).toMatchObject({
    tier: "manifest-static",
    category: "node-builtin",
    confidence: "medium",
  });
  expect(map.get("zero-dom-entry")).toMatchObject({
    tier: "manifest-static",
    category: "browser-dom",
    confidence: "medium",
  });
  expect(map.get("zero-pure-entry")).toMatchObject({
    tier: "manifest-static",
    category: "pure-js-candidate",
    confidence: "low",
  });
  expect(map.get("zero-no-entry")).toMatchObject({
    tier: "manifest-static",
    category: "pure-js-candidate",
    confidence: "low",
  });
  expect(map.has("symlinked-pkg")).toBe(false);
  expect(map.has("../escape")).toBe(false);
  // Symlinked entry skips file scan and falls back to zero-dep manifest candidate (never reads outsideEntry).
  expect(map.get("symlinked-entry")).toMatchObject({
    tier: "manifest-static",
    category: "pure-js-candidate",
  });
});

it("classifies namespace patterns, devDependencies section scope, and skips local/internal modules", () => {
  const apiModules = [
    "@kit.CoreFileKit",
    "@system.app",
    "node:buffer",
    "bun:test",
    "fs",
    "@electron/remote",
    "react-native-svg",
    "@tarojs/components",
    "wxt",
    "@vitejs/plugin-vue",
    "@nestjs/common",
    "vue-router",
    "i18next",
    "@codemirror/state",
    "jsdom",
    "@ohos/lottie",
    "@vue/test-utils",
    "@vue/devtools-api",
    "@faker-js/faker",
    "faker",
    "h3",
    "./local",
    "internal-pkg",
    "totally-unknown-pkg",
  ];
  const triage = buildAdvisoryTriage({
    report: emptyScan(),
    dependencies: [
      unknownDep("dev-only-tool", "devDependencies"),
      unknownDep("shared-pkg", "dependencies"),
      unknownDep("shared-pkg", "devDependencies"),
      unknownDep("workspace-pkg", "dependencies", "workspace:*"),
      unknownDep("local-ref", "dependencies", "[local-reference]"),
      unknownDep("rimraf", "dependencies"),
    ],
    apiAssessments: apiModules.map((mod, idx) => ({
      location: { path: "src/a.ts", line: idx + 1, column: 1 },
      module: mod,
      path: ["run"],
      kind: "call",
      optional: false,
      status: "unknown",
      reason:
        mod === "internal-pkg" ? "local-internal-module" : "no-exact-rule",
      recommendedAction: "verify",
    })),
  });

  const depMap = new Map(
    triage.dependencies.map((d) => [`${d.section}:${d.name}`, d]),
  );
  expect(depMap.get("devDependencies:dev-only-tool")).toMatchObject({
    tier: "section-scope",
    category: "dev-tooling",
  });
  // Runtime declaration prevents section-scope downgrading on shared-pkg
  expect(depMap.has("dependencies:shared-pkg")).toBe(false);
  expect(depMap.has("dependencies:workspace-pkg")).toBe(false);
  expect(depMap.has("dependencies:local-ref")).toBe(false);
  expect(depMap.get("dependencies:rimraf")).toMatchObject({
    tier: "namespace-pattern",
    category: "dev-tooling",
  });

  const modMap = new Map(triage.apiModules.map((m) => [m.module, m.category]));
  expect(modMap.get("@kit.CoreFileKit")).toBe("harmonyos-sdk");
  expect(modMap.get("@system.app")).toBe("harmonyos-legacy-system");
  expect(modMap.get("node:buffer")).toBe("node-builtin");
  expect(modMap.get("bun:test")).toBe("bun-deno-builtin");
  expect(modMap.get("fs")).toBe("node-builtin");
  expect(modMap.get("@electron/remote")).toBe("desktop-electron");
  expect(modMap.get("react-native-svg")).toBe("rn-expo-bridge");
  expect(modMap.get("@tarojs/components")).toBe("cross-platform-miniapp");
  expect(modMap.get("wxt")).toBe("browser-extension");
  expect(modMap.get("@vitejs/plugin-vue")).toBe("dev-tooling");
  expect(modMap.get("@nestjs/common")).toBe("node-server");
  expect(modMap.get("vue-router")).toBe("web-ui-framework");
  expect(modMap.get("i18next")).toBe("i18n-library");
  expect(modMap.get("@codemirror/state")).toBe("ui-heavy-widget");
  expect(modMap.get("jsdom")).toBe("browser-dom");
  expect(modMap.get("@ohos/lottie")).toBe("harmonyos-sdk");
  expect(modMap.get("@vue/test-utils")).toBe("dev-tooling");
  expect(modMap.get("@vue/devtools-api")).toBe("dev-tooling");
  expect(modMap.get("@faker-js/faker")).toBe("dev-tooling");
  expect(modMap.get("faker")).toBe("dev-tooling");
  expect(modMap.get("h3")).toBe("node-server");
  expect(modMap.has("./local")).toBe(false);
  expect(modMap.has("internal-pkg")).toBe(false);
  expect(modMap.has("totally-unknown-pkg")).toBe(false);
  expect(triage.summary.unclassifiedExternalApiCalls).toBe(1);
});

it("attaches schema-valid advisoryTriage without overriding verified negative controls", async () => {
  const dir = await makeTempDir();
  await writeFile(
    join(dir, "package.json"),
    JSON.stringify({
      name: "demo",
      dependencies: { zod: "3.23.8", axios: "1.7.9" },
      devDependencies: { vitest: "2.0.0" },
    }),
  );
  await writeFile(
    join(dir, "package-lock.json"),
    JSON.stringify({
      name: "demo",
      lockfileVersion: 3,
      packages: {
        "": {
          name: "demo",
          dependencies: { zod: "3.23.8", axios: "1.7.9" },
          devDependencies: { vitest: "2.0.0" },
        },
        "node_modules/zod": { version: "3.23.8" },
        "node_modules/axios": { version: "1.7.9" },
        "node_modules/vitest": { version: "2.0.0", dev: true },
      },
    }),
  );
  await writeFile(
    join(dir, "main.ts"),
    "import axios from 'axios';\nimport 'zod';\naxios.isCancel(new Error('x'));\n",
  );
  const scan = await scanProject(dir, target);
  const rulesText = await readFile(
    "data/rules/harmonyos-api-rules.json",
    "utf8",
  );
  const knowledgeRaw = JSON.parse(
    await readFile("data/knowledge/package-compatibility.json", "utf8"),
  ) as { generatedAt: string };
  const store = await loadKnowledgeStore(
    "data/knowledge/package-compatibility.json",
    knowledgeRaw.generatedAt,
  );

  const withoutHeuristics = assessReport(scan, {
    rulesText,
    knowledge: store,
    asOf: knowledgeRaw.generatedAt,
  });
  expect(withoutHeuristics.advisoryTriage).toBeUndefined();

  const withHeuristics = assessReport(scan, {
    rulesText,
    knowledge: store,
    asOf: knowledgeRaw.generatedAt,
    enableHeuristics: true,
    projectDir: dir,
  });
  expect(validateAssessment(withHeuristics)).toBe(true);
  expect(withHeuristics.advisoryTriage).toBeDefined();
  expect(
    withHeuristics.dependencies.find((d) => d.name === "zod")?.classification,
  ).toBe("unknown");
  expect(
    withHeuristics.apiAssessments.find(
      (a) => a.module === "axios" && a.path.includes("isCancel"),
    )?.status,
  ).toBe("unknown");
  expect(
    withHeuristics.advisoryTriage?.dependencies.find(
      (d) => d.name === "vitest",
    ),
  ).toMatchObject({ category: "dev-tooling" });
});

it("extracts babel-plugin-module-resolver and jsconfig aliases while skipping node_modules", async () => {
  const dir = await makeTempDir();
  await writeFile(
    join(dir, "babel.config.js"),
    `module.exports = {
      plugins: [
        ['module-resolver', {
          alias: {
            '@app': './app',
            '@shared': '../shared',
            '@vendor': './node_modules/vendor'
          }
        }]
      ]
    };`,
  );
  await writeFile(
    join(dir, "jsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        paths: {
          "#utils/*": ["./src/utils/*"],
          crypto: ["./src/crypto.ts"],
        },
      },
    }),
  );
  const patterns = collectTsconfigAliasPatterns(dir);
  expect(patterns).toEqual([
    "@app",
    "@app/*",
    "@shared",
    "@shared/*",
    "#utils/*",
  ]);
  expect(matchesTsconfigAlias("@app/store", patterns)).toBe(true);
  expect(matchesTsconfigAlias("#utils/date", patterns)).toBe(true);
  expect(matchesTsconfigAlias("@vendor/pkg", patterns)).toBe(false);
  expect(matchesTsconfigAlias("crypto", patterns)).toBe(false);
});

it("handles baseUrl src/*, malformed configs, symlinks, and non-module-resolver babel configs safely", async () => {
  const dir = await makeTempDir();
  const outside = await makeTempDir("arkcompat-outside-ts-");
  await mkdir(join(dir, "src"), { recursive: true });
  await mkdir(join(dir, "nested"), { recursive: true });
  await writeFile(
    join(dir, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { baseUrl: "./" } }),
  );
  await writeFile(join(dir, "tsconfig.bad.json"), "{ invalid json");
  await writeFile(join(dir, "tsconfig.null.json"), "null");
  await writeFile(join(dir, "tsconfig.noopts.json"), JSON.stringify({}));
  await writeFile(
    join(dir, "tsconfig.nopaths.json"),
    JSON.stringify({ compilerOptions: { strict: true } }),
  );
  await writeFile(
    join(dir, "tsconfig.badpaths.json"),
    JSON.stringify({ compilerOptions: { paths: "not-an-object" } }),
  );
  await writeFile(
    join(dir, "nested", "babel.config.js"),
    "module.exports = { plugins: ['other-plugin'] };",
  );
  await writeFile(
    join(dir, "babel.config.cjs"),
    "module.exports = { plugins: ['module-resolver'] };",
  );
  const extCfg = join(outside, "tsconfig.ext.json");
  await writeFile(
    extCfg,
    JSON.stringify({ compilerOptions: { paths: { "@ext/*": ["./src/*"] } } }),
  );
  await symlink(extCfg, join(dir, "tsconfig.link.json"));
  const patterns = collectTsconfigAliasPatterns(dir);
  expect(patterns).toEqual(["src/*"]);
  expect(matchesTsconfigAlias("src/utils", patterns)).toBe(true);
  expect(matchesTsconfigAlias("@ext/foo", patterns)).toBe(false);
});

it("extracts Node.js package.json #subpath imports (including conditional maps) while skipping node_modules targets", async () => {
  const dir = await makeTempDir();
  await writeFile(
    join(dir, "package.json"),
    JSON.stringify({
      name: "subpath-demo",
      imports: {
        "#redux": "./src/redux/index.ts",
        "#platform/server/sqlite": {
          electron: "./src/platform/sqlite.electron.ts",
          default: "./src/platform/sqlite.ts",
        },
        "#shared/*": "./src/shared/*.ts",
        "#vendor/*": "./node_modules/vendor/*.js",
        "#bad-type": 123,
        "#mid/*/end": "./src/*.ts",
        invalidBare: "./src/bad.ts",
      },
    }),
  );
  const patterns = collectTsconfigAliasPatterns(dir);
  expect(patterns).toEqual(["#platform/server/sqlite", "#redux", "#shared/*"]);
  expect(matchesTsconfigAlias("#redux", patterns)).toBe(true);
  expect(matchesTsconfigAlias("#platform/server/sqlite", patterns)).toBe(true);
  expect(matchesTsconfigAlias("#shared/months", patterns)).toBe(true);
  expect(matchesTsconfigAlias("#vendor/foo", patterns)).toBe(false);
  expect(matchesTsconfigAlias("invalidBare", patterns)).toBe(false);
});

it("keeps high-confidence dev-tooling packages as dev-tooling when graph-taint only hits node-server utilities", () => {
  const nodes = ["eslint", "glob"].map((name) => ({
    id: `${name}@1.0.0`,
    name,
    installName: name,
    version: "1.0.0",
    link: false,
  }));
  const triage = buildAdvisoryTriage({
    report: emptyScan({
      dependencyGraph: {
        source: "package-lock.json",
        lockfileVersion: 3,
        nodes,
        edges: [
          {
            from: "eslint@1.0.0",
            to: "glob@1.0.0",
            name: "glob",
            specifier: "1.0.0",
            section: "dependencies",
            resolution: "locked",
          },
        ],
      },
    }),
    dependencies: [unknownDep("eslint")],
    apiAssessments: [],
  });
  expect(triage.dependencies[0]).toMatchObject({
    name: "eslint",
    tier: "namespace-pattern",
    category: "dev-tooling",
  });
});

it("never mislabels build tools, vue-router, or @nestjs/* as native-addon via esbuild/fsevents/unplugin/chokidar", () => {
  const names = [
    "vue-router",
    "unplugin",
    "esbuild",
    "sass",
    "chokidar",
    "fsevents",
    "@vitejs/plugin-vue",
    "vite",
    "@nestjs/apollo",
    "prisma",
    "ssh2-sftp-client",
    "ssh2",
    "nan",
    "@louislam/sqlite3",
    "@mapbox/node-pre-gyp",
    "ts-jest",
    "@jest/transform",
    "jest-haste-map",
    "@parcel/watcher",
    "node-addon-api",
  ];
  const nodes = names.map((name) => ({
    id: `${name}@1.0.0`,
    name,
    installName: name,
    version: "1.0.0",
    link: false,
  }));
  const edge = (from: string, to: string) => ({
    from: `${from}@1.0.0`,
    to: `${to}@1.0.0`,
    name: to,
    specifier: "1.0.0",
    section: "dependencies" as const,
    resolution: "locked" as const,
  });
  const triage = buildAdvisoryTriage({
    report: emptyScan({
      dependencyGraph: {
        source: "package-lock.json",
        lockfileVersion: 3,
        nodes,
        edges: [
          edge("vue-router", "unplugin"),
          edge("unplugin", "esbuild"),
          edge("sass", "chokidar"),
          edge("chokidar", "fsevents"),
          edge("@vitejs/plugin-vue", "vite"),
          edge("vite", "esbuild"),
          edge("@nestjs/apollo", "prisma"),
          edge("prisma", "chokidar"),
          edge("ssh2-sftp-client", "ssh2"),
          edge("ssh2", "nan"),
          edge("@louislam/sqlite3", "@mapbox/node-pre-gyp"),
          edge("ts-jest", "@jest/transform"),
          edge("@jest/transform", "jest-haste-map"),
          edge("jest-haste-map", "@parcel/watcher"),
          edge("@parcel/watcher", "node-addon-api"),
        ],
      },
    }),
    dependencies: [
      "vue-router",
      "sass",
      "@vitejs/plugin-vue",
      "vite",
      "@nestjs/apollo",
      "ts-jest",
      "ssh2-sftp-client",
      "@louislam/sqlite3",
    ].map((n) => unknownDep(n)),
    apiAssessments: [],
  });
  const byName = new Map(triage.dependencies.map((d) => [d.name, d]));
  expect(byName.get("vue-router")?.category).toBe("web-ui-framework");
  expect(byName.get("sass")?.category).toBe("dev-tooling");
  expect(byName.get("@vitejs/plugin-vue")?.category).toBe("dev-tooling");
  expect(byName.get("vite")?.category).toBe("dev-tooling");
  expect(byName.get("@nestjs/apollo")?.category).toBe("node-server");
  expect(byName.get("ts-jest")).toMatchObject({
    tier: "namespace-pattern",
    category: "dev-tooling",
  });
  expect(byName.get("ssh2-sftp-client")).toMatchObject({
    tier: "graph-taint",
    category: "native-addon",
    via: ["ssh2-sftp-client", "ssh2", "nan"],
  });
  expect(byName.get("@louislam/sqlite3")).toMatchObject({
    tier: "graph-taint",
    category: "native-addon",
    via: ["@louislam/sqlite3", "@mapbox/node-pre-gyp"],
  });
});

it("classifies contentlayer, tstyche, @tauri-apps/*, wasm32 bindings, @editorjs/*, @lezer/*, @opentelemetry/*, and Deno npm: specifiers", () => {
  const apiModules = [
    "contentlayer/generated",
    "next-auth/react",
    "tstyche",
    "@tauri-apps/api/core",
    "@oxc-parser/binding-wasm32-wasip1",
    "@editorjs/editorjs",
    "@lezer/highlight",
    "@opentelemetry/api",
    "npm:mitata",
  ];
  const triage = buildAdvisoryTriage({
    report: emptyScan(),
    dependencies: [
      unknownDep("contentlayer"),
      unknownDep("next-auth"),
      unknownDep("kafkajs"),
      unknownDep("@tauri-apps/plugin-fs"),
      unknownDep("morgan"),
    ],
    apiAssessments: apiModules.map((mod, idx) => ({
      location: { path: "src/b.ts", line: idx + 1, column: 1 },
      module: mod,
      path: ["run"],
      kind: "call",
      optional: false,
      status: "unknown",
      reason: "no-exact-rule",
      recommendedAction: "verify",
    })),
  });
  const modMap = new Map(triage.apiModules.map((m) => [m.module, m.category]));
  expect(modMap.get("contentlayer/generated")).toBe("web-ui-framework");
  expect(modMap.get("next-auth/react")).toBe("web-ui-framework");
  expect(modMap.get("tstyche")).toBe("dev-tooling");
  expect(modMap.get("@tauri-apps/api/core")).toBe("native-addon");
  expect(modMap.get("@oxc-parser/binding-wasm32-wasip1")).toBe("native-addon");
  expect(modMap.get("@editorjs/editorjs")).toBe("ui-heavy-widget");
  expect(modMap.get("@lezer/highlight")).toBe("ui-heavy-widget");
  expect(modMap.get("@opentelemetry/api")).toBe("node-server");
  expect(modMap.get("npm:mitata")).toBe("bun-deno-builtin");

  const depMap = new Map(triage.dependencies.map((d) => [d.name, d.category]));
  expect(depMap.get("contentlayer")).toBe("web-ui-framework");
  expect(depMap.get("next-auth")).toBe("web-ui-framework");
  expect(depMap.get("kafkajs")).toBe("node-server");
  expect(depMap.get("@tauri-apps/plugin-fs")).toBe("native-addon");
  expect(depMap.get("morgan")).toBe("node-server");
});

it("classifies direct nodeServerSeedPackages (execa, dockerode, testcontainers, MCP server) and browser DOM libs (sortablejs, clipboard, swiper, @sentry/browser)", () => {
  const triage = buildAdvisoryTriage({
    report: emptyScan(),
    dependencies: [
      unknownDep("execa"),
      unknownDep("dockerode"),
      unknownDep("testcontainers"),
      unknownDep("@modelcontextprotocol/server"),
      unknownDep("sortablejs"),
      unknownDep("clipboard"),
      unknownDep("swiper"),
      unknownDep("@sentry/browser"),
    ],
    apiAssessments: [],
  });
  const map = new Map(triage.dependencies.map((d) => [d.name, d]));
  for (const name of [
    "execa",
    "dockerode",
    "testcontainers",
    "@modelcontextprotocol/server",
  ]) {
    expect(map.get(name)).toMatchObject({
      tier: "namespace-pattern",
      category: "node-server",
    });
  }
  for (const name of ["sortablejs", "clipboard", "swiper", "@sentry/browser"]) {
    expect(map.get(name)).toMatchObject({
      tier: "namespace-pattern",
      category: "browser-dom",
    });
  }
});

it("detects SvelteKit $lib aliases without executing svelte.config.js and classifies Batch 9 namespace patterns", async () => {
  const dir = await makeTempDir("arkcompat-svelte-alias-");
  await mkdir(join(dir, "src", "lib"), { recursive: true });
  await writeFile(join(dir, "svelte.config.js"), "export default {};\n");
  expect(collectTsconfigAliasPatterns(dir)).toEqual(["$lib", "$lib/*"]);
  expect(matchesTsconfigAlias("$lib/stores/session", ["$lib", "$lib/*"])).toBe(
    true,
  );

  const triage = buildAdvisoryTriage({
    report: emptyScan(),
    dependencies: [
      unknownDep("drizzle-orm"),
      unknownDep("@trpc/server"),
      unknownDep("@aws-sdk/client-s3"),
      unknownDep("@mantine/core"),
      unknownDep("radix-ui"),
      unknownDep("@xterm/xterm"),
      unknownDep("@floating-ui/dom"),
      unknownDep("y-indexeddb"),
      unknownDep("oxlint"),
    ],
    apiAssessments: [],
  });
  const map = new Map(triage.dependencies.map((d) => [d.name, d.category]));
  expect(map.get("drizzle-orm")).toBe("node-server");
  expect(map.get("@trpc/server")).toBe("node-server");
  expect(map.get("@aws-sdk/client-s3")).toBe("node-server");
  expect(map.get("@mantine/core")).toBe("web-ui-framework");
  expect(map.get("radix-ui")).toBe("web-ui-framework");
  expect(map.get("@xterm/xterm")).toBe("ui-heavy-widget");
  expect(map.get("@floating-ui/dom")).toBe("browser-dom");
  expect(map.get("y-indexeddb")).toBe("browser-dom");
  expect(map.get("oxlint")).toBe("dev-tooling");

  const triage2 = buildAdvisoryTriage({
    report: emptyScan(),
    dependencies: [
      unknownDep("iconv-lite"),
      unknownDep("imapflow"),
      unknownDep("rss-parser"),
      unknownDep("rate-limiter-flexible"),
      unknownDep("workbox-window"),
      unknownDep("ua-parser-js"),
      unknownDep("prop-types"),
    ],
    apiAssessments: [
      {
        location: { path: "src/worker.ts", line: 1, column: 1 },
        module: "cloudflare:workers",
        path: ["env"],
        kind: "call",
        optional: false,
        status: "unknown",
        reason: "no-exact-rule",
        recommendedAction: "verify",
      },
    ],
  });
  const m2 = new Map(triage2.dependencies.map((d) => [d.name, d.category]));
  expect(m2.get("iconv-lite")).toBe("node-server");
  expect(m2.get("imapflow")).toBe("node-server");
  expect(m2.get("rss-parser")).toBe("node-server");
  expect(m2.get("rate-limiter-flexible")).toBe("node-server");
  expect(m2.get("workbox-window")).toBe("browser-dom");
  expect(m2.get("ua-parser-js")).toBe("browser-dom");
  expect(m2.get("prop-types")).toBe("web-ui-framework");
  expect(triage2.apiModules[0]?.category).toBe("bun-deno-builtin");

  // Depth-3 tsconfig.json aliases (e.g. examples/react/<app>/tsconfig.json)
  const monoDir = await makeTempDir("arkcompat-depth3-alias-");
  await mkdir(join(monoDir, "examples", "react", "app"), { recursive: true });
  await writeFile(
    join(monoDir, "examples", "react", "app", "tsconfig.json"),
    JSON.stringify({ compilerOptions: { paths: { "@/*": ["./src/*"] } } }),
  );
  expect(collectTsconfigAliasPatterns(monoDir)).toEqual(["@/*"]);

  const triage3 = buildAdvisoryTriage({
    report: emptyScan(),
    dependencies: [
      unknownDep("preact"),
      unknownDep("lit"),
      unknownDep("@dnd-kit/core"),
      unknownDep("hoist-non-react-statics"),
      unknownDep("polished"),
      unknownDep("body-scroll-lock"),
      unknownDep("jscodeshift"),
      unknownDep("@solidjs/testing-library"),
      unknownDep("srvx"),
      unknownDep("crossws"),
    ],
    apiAssessments: [
      {
        location: { path: "test.tsx", line: 1, column: 1 },
        module: "preact/test-utils",
        path: ["act"],
        kind: "call",
        optional: false,
        status: "unknown",
        reason: "no-exact-rule",
        recommendedAction: "verify",
      },
    ],
  });
  const m3 = new Map(triage3.dependencies.map((d) => [d.name, d.category]));
  expect(m3.get("preact")).toBe("web-ui-framework");
  expect(m3.get("lit")).toBe("web-ui-framework");
  expect(m3.get("@dnd-kit/core")).toBe("web-ui-framework");
  expect(m3.get("hoist-non-react-statics")).toBe("web-ui-framework");
  expect(m3.get("polished")).toBe("browser-dom");
  expect(m3.get("body-scroll-lock")).toBe("browser-dom");
  expect(m3.get("jscodeshift")).toBe("dev-tooling");
  expect(m3.get("@solidjs/testing-library")).toBe("dev-tooling");
  expect(m3.get("srvx")).toBe("node-server");
  expect(m3.get("crossws")).toBe("node-server");
  expect(triage3.apiModules[0]?.category).toBe("dev-tooling");
});
