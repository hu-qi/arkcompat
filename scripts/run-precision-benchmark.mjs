import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assessReport,
  buildAdvisoryTriage,
  collectTsconfigAliasPatterns,
  scanProject,
} from "../packages/core/dist/index.js";
import { loadKnowledgeStore } from "../packages/knowledge/dist/index.js";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const rulesText = readFileSync(join(root, "data/rules/harmonyos-api-rules.json"), "utf8");
const kbPath = join(root, "data/knowledge/package-compatibility.json");
const kbMeta = JSON.parse(readFileSync(kbPath, "utf8"));
const asOf = kbMeta.generatedAt;
const knowledge = await loadKnowledgeStore(kbPath, asOf);

function rate(num, den) {
  return den === 0 ? 0 : Number(((num / den) * 100).toFixed(2));
}

function confusionMetrics(items, predFn) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const failures = [];
  for (const item of items) {
    const predicted = predFn(item);
    if (item.expectedPositive && predicted) tp++;
    else if (!item.expectedPositive && predicted) {
      fp++;
      failures.push({ id: item.id, kind: "FP", note: item.note });
    } else if (!item.expectedPositive && !predicted) tn++;
    else {
      fn++;
      failures.push({ id: item.id, kind: "FN", note: item.note });
    }
  }
  return {
    total: items.length,
    tp,
    fp,
    tn,
    fn,
    precisionPct: rate(tp, tp + fp),
    recallPct: rate(tp, tp + fn),
    fprPct: rate(fp, fp + tn),
    failures,
  };
}

const work = mkdtempSync(join(tmpdir(), "arkcompat-bench-"));
try {
  // 1. API incompatibility Precision / Recall / FPR suite (positive incompatible + shadowed/safe/negative controls)
  const apiDir = join(work, "api-cases");
  mkdirSync(apiDir, { recursive: true });
  writeFileSync(join(apiDir, "package.json"), JSON.stringify({ name: "api-bench", private: true }));
  writeFileSync(
    join(apiDir, "cases.ts"),
    [
      'import * as fs from "node:fs";',
      'import { readFile } from "node:fs/promises";',
      'import crypto from "node:crypto";',
      'import http from "node:http";',
      'import cp from "node:child_process";',
      'import os from "node:os";',
      'import path from "node:path";',
      'import axios from "axios";',
      'import { format } from "./local-helper";',
      'import { load } from "#shared/loader";',
      // Positive incompatible calls (line 11-20)
      'fs.readFileSync("a");',
      'readFile("b");',
      'crypto.randomBytes(16);',
      'http.createServer();',
      'cp.execSync("echo hi");',
      'os.platform();',
      'path.join("a", "b");',
      'document.getElementById("root");',
      'window.localStorage.getItem("k");',
      'new XMLHttpRequest();',
      // Negative controls: shadowed locals, safe JS builtins, axios.isCancel, local/subpath imports
      'function shadowed(readFile: (s: string) => void) { readFile("local"); }',
      'const safeJson = JSON.parse("{}");',
      'const safeArr = Array.from([1, 2, 3]);',
      'const safeMap = new Map<string, number>();',
      'axios.isCancel(new Error("x"));',
      'format(safeJson, safeArr, safeMap);',
      'load();',
      'shadowed(() => {});',
    ].join("\n"),
  );
  writeFileSync(
    join(apiDir, "package.json"),
    JSON.stringify({
      name: "api-bench",
      private: true,
      imports: { "#shared/*": "./src/shared/*.ts" },
      dependencies: { axios: "1.7.9" },
    }),
  );
  const apiScan = await scanProject(apiDir, {
    os: "HarmonyOS",
    release: "6.0.0",
    runtime: "arkts",
    apiLevel: 20,
  });
  const apiAliases = collectTsconfigAliasPatterns(apiDir);
  const apiAssess = assessReport(apiScan, {
    rulesText,
    knowledge,
    asOf,
    tsconfigAliases: apiAliases,
    enableHeuristics: true,
    projectDir: apiDir,
  });
  const isIncompat = (pred) =>
    apiAssess.apiAssessments.some((a) => pred(a) && a.status === "incompatible");
  const apiCases = [
    { id: "node:fs.readFileSync", expectedPositive: true, check: (a) => a.module === "node:fs" && a.path.includes("readFileSync") },
    { id: "node:fs/promises.readFile", expectedPositive: true, check: (a) => a.module === "node:fs/promises" && a.path.includes("readFile") },
    { id: "node:crypto.randomBytes", expectedPositive: true, check: (a) => a.module === "node:crypto" && a.path.includes("randomBytes") },
    { id: "node:http.createServer", expectedPositive: true, check: (a) => a.module === "node:http" && a.path.includes("createServer") },
    { id: "node:child_process.execSync", expectedPositive: true, check: (a) => a.module === "node:child_process" && a.path.includes("execSync") },
    { id: "node:os.platform", expectedPositive: true, check: (a) => a.module === "node:os" && a.path.includes("platform") },
    { id: "node:path.join", expectedPositive: true, check: (a) => a.module === "node:path" && a.path.includes("join") },
    { id: "document.getElementById", expectedPositive: true, check: (a) => a.module === "globalThis" && a.path[0] === "document" && a.path.includes("getElementById") },
    { id: "window.localStorage.getItem", expectedPositive: true, check: (a) => a.module === "globalThis" && a.path[0] === "window" && a.path.includes("localStorage") },
    { id: "XMLHttpRequest", expectedPositive: true, check: (a) => a.module === "globalThis" && a.path[0] === "XMLHttpRequest" },
    // Negatives
    { id: "shadowed-readFile", expectedPositive: false, check: (a) => a.location.line === 21 },
    { id: "safe-JSON-parse", expectedPositive: false, check: (a) => a.module === "globalThis" && a.path[0] === "JSON" },
    { id: "safe-Array-from", expectedPositive: false, check: (a) => a.module === "globalThis" && a.path[0] === "Array" },
    { id: "safe-Map", expectedPositive: false, check: (a) => a.module === "globalThis" && a.path[0] === "Map" },
    { id: "neg-axios.isCancel", expectedPositive: false, check: (a) => a.module === "axios" && a.path.includes("isCancel") },
    { id: "neg-relative-local", expectedPositive: false, check: (a) => a.module === "./local-helper" },
    { id: "neg-subpath-import", expectedPositive: false, check: (a) => a.module === "#shared/loader" },
  ];
  const apiMetrics = confusionMetrics(apiCases, (c) => isIncompat(c.check));
  const negativeMatchesObserved = {
    "neg-axios.isCancel": apiAssess.apiAssessments.some((a) => a.module === "axios" && a.path.includes("isCancel") && a.status === "unknown"),
    "neg-relative-local": apiAssess.apiAssessments.some((a) => a.module === "./local-helper" && a.status === "unknown"),
    "neg-subpath-import": apiAssess.apiAssessments.some((a) => a.module === "#shared/loader" && a.status === "unknown" && a.reason === "local-internal-module"),
  };

  // 2. Dependency classification Precision / Recall / FPR
  const depDir = join(work, "dep-cases");
  mkdirSync(depDir, { recursive: true });
  const depManifest = {
    name: "dep-bench",
    private: true,
    dependencies: {
      axios: "1.7.9",
      "crypto-js": "4.2.0",
      "date-fns": "4.1.0",
      "fuse.js": "6.6.2",
      "fuse-v7": "npm:fuse.js@7.5.0",
      dayjs: "1.11.13",
      clsx: "2.1.1",
      "clsx-v1": "npm:clsx@1.2.1",
      mitt: "3.0.1",
      "crc-32": "1.2.2",
      "lodash.throttle": "4.1.1",
      "tailwind-merge": "3.7.3",
      "highlight.js": "11.13.0",
      colord: "2.14.1",
      destr: "2.0.5",
      radix3: "1.1.2",
      thenby: "1.4.1",
      "lz-string": "1.5.0",
      "lru-cache": "11.6.8",
      "base-64": "1.0.0",
      klona: "2.0.6",
      "lodash.debounce": "4.0.8",
      redux: "5.0.1",
      "redux-v4": "npm:redux@4.2.1",
      marked: "18.4.4",
      "marked-v14": "npm:marked@14.1.4",
      "marked-v17": "npm:marked@17.0.5",
      "tailwind-merge-v1": "npm:tailwind-merge@1.12.0",
      "cva-v04": "npm:class-variance-authority@0.4.0",
      "crc-32-v0": "npm:crc-32@0.3.0",
      "js-yaml": "4.1.0",
      linkifyjs: "4.3.2",
      rfc6902: "5.1.1",
      "fractional-indexing-jittered": "1.0.0",
      re2js: "1.1.0",
      acorn: "8.19.2",
      "acorn-walk": "8.3.5",
      ms: "2.1.3",
      bytes: "3.1.2",
      "class-variance-authority": "0.7.1",
      reselect: "5.1.1",
      "path-browserify": "1.0.1",
      jotai: "2.12.5",
      sharp: "0.33.5",
      "vue-router": "5.7.7",
      pinia: "4.1.1",
      "@vueuse/core": "15.1.0",
      "vue-i18n": "11.7.1",
      zod: "3.23.8",
      "mismatched-pkg": "^2.0.0",
      "ws-local": "workspace:*",
    },
  };
  writeFileSync(join(depDir, "package.json"), JSON.stringify(depManifest));
  writeFileSync(
    join(depDir, "package-lock.json"),
    JSON.stringify({
      name: "dep-bench",
      lockfileVersion: 3,
      packages: {
        "": { name: "dep-bench", dependencies: depManifest.dependencies },
        "node_modules/axios": { version: "1.7.9" },
        "node_modules/crypto-js": { version: "4.2.0" },
        "node_modules/date-fns": { version: "4.1.0" },
        "node_modules/fuse.js": { version: "6.6.2" },
        "node_modules/fuse-v7": { name: "fuse.js", version: "7.5.0" },
        "node_modules/dayjs": { version: "1.11.13" },
        "node_modules/clsx": { version: "2.1.1" },
        "node_modules/clsx-v1": { name: "clsx", version: "1.2.1" },
        "node_modules/mitt": { version: "3.0.1" },
        "node_modules/crc-32": { version: "1.2.2" },
        "node_modules/lodash.throttle": { version: "4.1.1" },
        "node_modules/tailwind-merge": { version: "3.7.3" },
        "node_modules/highlight.js": { version: "11.13.0" },
        "node_modules/colord": { version: "2.14.1" },
        "node_modules/destr": { version: "2.0.5" },
        "node_modules/radix3": { version: "1.1.2" },
        "node_modules/thenby": { version: "1.4.1" },
        "node_modules/lz-string": { version: "1.5.0" },
        "node_modules/lru-cache": { version: "11.6.8" },
        "node_modules/base-64": { version: "1.0.0" },
        "node_modules/klona": { version: "2.0.6" },
        "node_modules/lodash.debounce": { version: "4.0.8" },
        "node_modules/redux": { version: "5.0.1" },
        "node_modules/redux-v4": { name: "redux", version: "4.2.1" },
        "node_modules/marked": { version: "18.4.4" },
        "node_modules/marked-v14": { name: "marked", version: "14.1.4" },
        "node_modules/marked-v17": { name: "marked", version: "17.0.5" },
        "node_modules/tailwind-merge-v1": {
          name: "tailwind-merge",
          version: "1.12.0",
        },
        "node_modules/cva-v04": {
          name: "class-variance-authority",
          version: "0.4.0",
        },
        "node_modules/crc-32-v0": { name: "crc-32", version: "0.3.0" },
        "node_modules/js-yaml": { version: "4.1.0" },
        "node_modules/linkifyjs": { version: "4.3.2" },
        "node_modules/rfc6902": { version: "5.1.1" },
        "node_modules/fractional-indexing-jittered": { version: "1.0.0" },
        "node_modules/re2js": { version: "1.1.0" },
        "node_modules/acorn": { version: "8.19.2" },
        "node_modules/acorn-walk": { version: "8.3.5" },
        "node_modules/ms": { version: "2.1.3" },
        "node_modules/bytes": { version: "3.1.2" },
        "node_modules/class-variance-authority": { version: "0.7.1" },
        "node_modules/reselect": { version: "5.1.1" },
        "node_modules/path-browserify": { version: "1.0.1" },
        "node_modules/jotai": { version: "2.12.5" },
        "node_modules/sharp": { version: "0.33.5" },
        "node_modules/vue-router": { version: "5.7.7" },
        "node_modules/pinia": { version: "4.1.1" },
        "node_modules/@vueuse/core": { version: "15.1.0" },
        "node_modules/vue-i18n": { version: "11.7.1" },
        "node_modules/zod": { version: "3.23.8" },
        "node_modules/mismatched-pkg": { version: "1.0.0" },
      },
    }),
  );
  const depScan = await scanProject(depDir, {
    os: "HarmonyOS",
    release: "6.0.0",
    runtime: "arkts",
    apiLevel: 20,
  });
  const depAssess = assessReport(depScan, {
    rulesText,
    knowledge,
    asOf,
    enableHeuristics: true,
    projectDir: depDir,
  });
  const depByName = new Map(depAssess.dependencies.map((d) => [d.name, d]));
  const depCases = [
    { id: "axios->ohpm-release", name: "axios", expectedPositive: true, expectedCls: "recommended-substitute" },
    { id: "crypto-js->ohpm-release", name: "crypto-js", expectedPositive: true, expectedCls: "recommended-substitute" },
    { id: "date-fns->ohpm-release", name: "date-fns", expectedPositive: true, expectedCls: "recommended-substitute" },
    { id: "fuse.js@6->ohpm-release", name: "fuse.js", expectedPositive: true, expectedCls: "recommended-substitute" },
    { id: "dayjs->pure-js", name: "dayjs", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "clsx->pure-js", name: "clsx", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "clsx@1->pure-js", name: "clsx-v1", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "mitt->pure-js", name: "mitt", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "crc-32->pure-js", name: "crc-32", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "lodash.throttle->pure-js", name: "lodash.throttle", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "tailwind-merge->pure-js", name: "tailwind-merge", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "highlight.js->pure-js", name: "highlight.js", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "colord->pure-js", name: "colord", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "destr->pure-js", name: "destr", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "radix3->pure-js", name: "radix3", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "thenby->pure-js", name: "thenby", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "lz-string->pure-js", name: "lz-string", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "lru-cache->pure-js", name: "lru-cache", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "base-64->pure-js", name: "base-64", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "klona->pure-js", name: "klona", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "lodash.debounce->pure-js", name: "lodash.debounce", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "redux->pure-js", name: "redux", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "redux@4->pure-js", name: "redux-v4", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "marked->pure-js", name: "marked", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "marked@14->pure-js", name: "marked-v14", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "marked@17->pure-js", name: "marked-v17", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "tailwind-merge@1->pure-js", name: "tailwind-merge-v1", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "cva@0.4->pure-js", name: "cva-v04", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "crc-32@0.3->pure-js", name: "crc-32-v0", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "js-yaml->pure-js", name: "js-yaml", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "linkifyjs->pure-js", name: "linkifyjs", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "rfc6902->pure-js", name: "rfc6902", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "fractional-indexing-jittered->pure-js", name: "fractional-indexing-jittered", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "re2js->pure-js", name: "re2js", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "acorn->pure-js", name: "acorn", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "acorn-walk->pure-js", name: "acorn-walk", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "ms->pure-js", name: "ms", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "bytes->pure-js", name: "bytes", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "class-variance-authority->pure-js", name: "class-variance-authority", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "reselect->pure-js", name: "reselect", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "path-browserify->pure-js", name: "path-browserify", expectedPositive: true, expectedCls: "pure-js-usable" },
    { id: "sharp->missing-port", name: "sharp", expectedPositive: true, expectedCls: "missing-port" },
    { id: "vue-router->missing-port", name: "vue-router", expectedPositive: true, expectedCls: "missing-port" },
    { id: "pinia->missing-port", name: "pinia", expectedPositive: true, expectedCls: "missing-port" },
    { id: "@vueuse/core->missing-port", name: "@vueuse/core", expectedPositive: true, expectedCls: "missing-port" },
    { id: "vue-i18n->missing-port", name: "vue-i18n", expectedPositive: true, expectedCls: "missing-port" },
    // Negatives must remain unknown
    { id: "neg-fuse-v7-not-v6-port", name: "fuse-v7", expectedPositive: false, expectedCls: "recommended-substitute", note: "@isrc/fuse.js@1.0.1 is ported from v6.6.2, must NOT match fuse.js@7.5.0" },
    { id: "neg-jotai-es2abc-crash", name: "jotai", expectedPositive: false, expectedCls: "pure-js-usable", note: "jotai@2.12.5 esm/vanilla/internals.mjs uses import.meta.env and crashes ArkCompiler es2abc" },
    { id: "neg-zod", name: "zod", expectedPositive: false, expectedCls: "recommended-substitute" },
    { id: "neg-mismatched", name: "mismatched-pkg", expectedPositive: false, expectedCls: "recommended-substitute" },
    { id: "neg-workspace", name: "ws-local", expectedPositive: false, expectedCls: "recommended-substitute" },
  ];
  const depMetrics = confusionMetrics(depCases, (c) => {
    const d = depByName.get(c.name);
    if (c.expectedPositive) return d?.classification === c.expectedCls;
    return d?.classification !== "unknown";
  });

  // 3. advisoryTriage native-addon Precision / Recall / FPR (must NOT mislabel build/watcher/framework packages)
  const taintNodes = [
    "ssh2-sftp-client",
    "ssh2",
    "nan",
    "@louislam/sqlite3",
    "@mapbox/node-pre-gyp",
    "isolated-vm",
    "node-gyp-build",
    "ts-jest",
    "@jest/transform",
    "jest-haste-map",
    "@parcel/watcher",
    "node-addon-api",
    "vite",
    "esbuild",
    "sass",
    "chokidar",
    "fsevents",
    "rollup",
    "unplugin",
    "@vitejs/plugin-vue",
    "@nestjs/apollo",
    "prisma",
    "vue-router",
  ].map((name) => ({ id: `${name}@1.0.0`, name, installName: name, version: "1.0.0", link: false }));
  const edge = (from, to) => ({
    from: `${from}@1.0.0`,
    to: `${to}@1.0.0`,
    name: to,
    specifier: "1.0.0",
    section: "dependencies",
    resolution: "locked",
  });
  const triage = buildAdvisoryTriage({
    report: {
      schemaVersion: "0.12.0",
      scannerVersion: "0.2.2",
      target: { os: "HarmonyOS", release: "6.0.0", runtime: "arkts", apiLevel: 20 },
      snapshots: { rules: "none", knowledge: "none" },
      dependencies: [],
      dependencyGraph: {
        source: "package-lock.json",
        lockfileVersion: 3,
        nodes: taintNodes,
        edges: [
          edge("ssh2-sftp-client", "ssh2"),
          edge("ssh2", "nan"),
          edge("@louislam/sqlite3", "@mapbox/node-pre-gyp"),
          edge("isolated-vm", "node-gyp-build"),
          edge("ts-jest", "@jest/transform"),
          edge("@jest/transform", "jest-haste-map"),
          edge("jest-haste-map", "@parcel/watcher"),
          edge("@parcel/watcher", "node-addon-api"),
          edge("vite", "esbuild"),
          edge("@vitejs/plugin-vue", "vite"),
          edge("sass", "chokidar"),
          edge("chokidar", "fsevents"),
          edge("rollup", "fsevents"),
          edge("vue-router", "unplugin"),
          edge("unplugin", "esbuild"),
          edge("@nestjs/apollo", "prisma"),
          edge("prisma", "chokidar"),
        ],
      },
      modules: [],
      references: [],
      apiUsages: [],
      findings: [],
      coverage: { dependencyGraph: "npm-lockfile-partial", sourceFiles: 0, compatibility: "not-evaluated", limitations: [] },
    },
    dependencies: [
      "ssh2-sftp-client",
      "@louislam/sqlite3",
      "isolated-vm",
      "ts-jest",
      "vite",
      "@vitejs/plugin-vue",
      "sass",
      "rollup",
      "vue-router",
      "@nestjs/apollo",
    ].map((name) => ({
      modulePath: ".",
      name,
      section: "dependencies",
      specifier: "1.0.0",
      resolvedVersion: "1.0.0",
      availability: "unknown",
      classification: "unknown",
      replacement: null,
      excludedRecordReasons: [],
      location: null,
      recommendedAction: "review",
    })),
    apiAssessments: [],
  });
  const taintMap = new Map(triage.dependencies.map((d) => [d.name, d]));
  const taintCases = [
    { id: "ssh2-sftp-client", expectedPositive: true },
    { id: "@louislam/sqlite3", expectedPositive: true },
    { id: "isolated-vm", expectedPositive: true },
    { id: "ts-jest", expectedPositive: false, note: "Jest TS transformer must stay dev-tooling" },
    { id: "vite", expectedPositive: false },
    { id: "@vitejs/plugin-vue", expectedPositive: false },
    { id: "sass", expectedPositive: false },
    { id: "rollup", expectedPositive: false },
    { id: "vue-router", expectedPositive: false },
    { id: "@nestjs/apollo", expectedPositive: false },
  ];
  const taintMetrics = confusionMetrics(taintCases, (c) => taintMap.get(c.id)?.category === "native-addon");

  const result = {
    schemaVersion: "0.1.0",
    benchmarkId: "precision-fpr-v1",
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    labelProvenance: "author-curated-engineering-benchmark (NOT a third-party independent audit)",
    knowledgeSnapshot: { id: kbMeta.snapshotId, records: kbMeta.records.length, asOf },
    suites: {
      apiIncompatibility: apiMetrics,
      dependencyClassification: depMetrics,
      nativeAddonTriagePrecision: taintMetrics,
    },
    negativeControlSanityChecks: negativeMatchesObserved,
  };
  writeFileSync(
    join(root, "docs/evidence/precision-fpr-benchmark-2026-12-27.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result, null, 2));
  if (
    apiMetrics.fp > 0 ||
    apiMetrics.fn > 0 ||
    depMetrics.fp > 0 ||
    depMetrics.fn > 0 ||
    taintMetrics.fp > 0 ||
    taintMetrics.fn > 0 ||
    Object.values(negativeMatchesObserved).some((ok) => !ok)
  ) {
    process.exitCode = 1;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
