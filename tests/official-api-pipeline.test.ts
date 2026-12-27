import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ajv } from "ajv";
import { afterEach, describe, expect, it } from "vitest";
import {
  evaluateApiRules,
  formatUnknownOhpmGapMarkdown,
  matchUnknownDependenciesInOhpmRegistry,
  parseOhpmRegistryIndex,
  scanProject,
} from "@arkcompat/core";
import type { KnowledgeSnapshot } from "@arkcompat/contracts";
import { queryKnowledge } from "../packages/knowledge/src/index.js";

const tempDirs: string[] = [];
afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })),
  );
});

describe("official API catalog and v3 rules pipeline", () => {
  it("contains complete Node built-ins, DOM globals, and cumulative SDK version index", async () => {
    const nodeIdx = JSON.parse(
      await readFile("data/catalog/node-builtins-index.json", "utf8"),
    );
    expect(nodeIdx.counts.total).toBeGreaterThanOrEqual(68);
    expect(nodeIdx.counts.publicModules).toBeGreaterThanOrEqual(50);
    expect(
      nodeIdx.modules.find((m: { name: string }) => m.name === "fs")
        .suggestedKit,
    ).toBe("@kit.CoreFileKit");
    expect(
      nodeIdx.modules.find((m: { name: string }) => m.name === "crypto")
        .suggestedKit,
    ).toBe("@kit.CryptoArchitectureKit");

    const domIdx = JSON.parse(
      await readFile("data/catalog/web-dom-globals-index.json", "utf8"),
    );
    expect(domIdx.counts.total).toBeGreaterThan(800);
    expect(
      domIdx.globals.some((g: { name: string }) => g.name === "indexedDB"),
    ).toBe(true);

    const sdkIdx = JSON.parse(
      await readFile("data/catalog/harmonyos-sdk-apis.json", "utf8"),
    );
    expect(sdkIdx.source.officialApiVersions).toContain("6.0.0(20)");
    expect(sdkIdx.source.officialApiVersions).toContain("6.1.1(24)");
    expect(sdkIdx.source.officialApiVersions).toContain("26.0.0");
    expect(sdkIdx.source.officialApiVersions).toContain("26.0.1");
    expect(
      sdkIdx.source.officialApiVersions.some((v: string) => v.includes("(25)")),
    ).toBe(false);
    expect(sdkIdx.counts.openharmonyKits).toBeGreaterThanOrEqual(45);
    expect(sdkIdx.counts.hmsKits).toBeGreaterThanOrEqual(50);
    expect(sdkIdx.counts.deprecatedAnnotations).toBeGreaterThan(1000);
  });

  it("validates harmonyos-api-rules.json and detects expanded Node/DOM globals", async () => {
    const schema = JSON.parse(
      await readFile("packages/contracts/api-rules.schema.json", "utf8"),
    );
    const rulesText = await readFile(
      "data/rules/harmonyos-api-rules.json",
      "utf8",
    );
    const parsed = JSON.parse(rulesText);
    const validate = new Ajv({ allErrors: true }).compile(schema);
    expect(validate(parsed)).toBe(true);
    expect(parsed.rules.length).toBeGreaterThanOrEqual(1000);
    expect(parsed.rules.length).toBeLessThanOrEqual(20000);

    const dir = await mkdtemp(join(tmpdir(), "arkcompat-v3-globals-"));
    tempDirs.push(dir);
    await writeFile(join(dir, "package.json"), "{}");
    await writeFile(
      join(dir, "index.ts"),
      [
        'import crypto from "node:crypto";',
        'import axios from "axios";',
        'crypto.createHash("sha256");',
        "indexedDB.open('db');",
        "new MutationObserver(() => {});",
        "new EventSource('/events');",
        "setImmediate(() => {});",
        "axios.CancelToken.source();",
      ].join("\n"),
    );

    const scanArkts = await scanProject(dir, {
      os: "HarmonyOS",
      release: "6.1.0",
      runtime: "arkts",
      apiLevel: 23,
    });
    const evalArkts = evaluateApiRules(scanArkts, rulesText);
    expect(evalArkts.schemaVersion).toBe("0.2.0");
    if (evalArkts.schemaVersion === "0.2.0") {
      expect(evalArkts.counts.incompatible).toBeGreaterThanOrEqual(6);
    }
    expect(
      evalArkts.results.some(
        (r) =>
          r.status === "incompatible" &&
          r.ruleId === "arkts.axios-default-cancel-token",
      ),
    ).toBe(true);
    expect(
      evalArkts.results.some(
        (r) =>
          r.status === "incompatible" &&
          r.ruleId === "arkts.node-builtin.node-crypto",
      ),
    ).toBe(true);
    expect(
      evalArkts.results.some(
        (r) =>
          r.status === "incompatible" && r.ruleId === "arkts.global.indexedDB",
      ),
    ).toBe(true);

    const scanArkweb = await scanProject(dir, {
      os: "HarmonyOS",
      release: "7.0.0",
      runtime: "arkweb",
      apiLevel: 26,
    });
    const evalArkweb = evaluateApiRules(scanArkweb, rulesText);
    expect(
      evalArkweb.results.some(
        (r) =>
          r.status === "incompatible" &&
          r.ruleId === "arkweb.node-builtin.node-crypto",
      ),
    ).toBe(true);
    expect(
      evalArkweb.results.some(
        (r) => r.usage.path[0] === "indexedDB" && r.status === "unknown",
      ),
    ).toBe(true);
  });
});

describe("cumulativeApiLevel opt-in knowledge matching", () => {
  it("preserves exact match by default and selects highest <= target API when opted in", async () => {
    const snapshot = JSON.parse(
      await readFile("data/knowledge/package-compatibility.json", "utf8"),
    ) as KnowledgeSnapshot;
    const asOf = snapshot.generatedAt;

    // Default exact match rejects API 23 for API 20 record.
    const exact23 = queryKnowledge(
      snapshot,
      {
        package: "axios",
        version: "1.21.1",
        target: {
          os: "HarmonyOS",
          release: "6.1.0",
          runtime: "arkts",
          apiLevel: 23,
        },
      },
      asOf,
    );
    expect(exact23.matches).toHaveLength(0);

    // Cumulative opt-in matches API 20 record at API 23.
    const cum23 = queryKnowledge(
      snapshot,
      {
        package: "axios",
        version: "1.21.1",
        target: {
          os: "HarmonyOS",
          release: "6.1.0",
          runtime: "arkts",
          apiLevel: 23,
        },
      },
      asOf,
      { cumulativeApiLevel: true },
    );
    expect(cum23.matches.map((m) => m.id)).toEqual([
      "npm.axios.to.ohos-axios.api20",
    ]);

    // Cumulative opt-in picks API 26 record over API 20 when targeting API 26.
    const cum26 = queryKnowledge(
      snapshot,
      {
        package: "axios",
        version: "1.21.1",
        target: {
          os: "HarmonyOS",
          release: "7.0.0",
          runtime: "arkts",
          apiLevel: 26,
        },
      },
      asOf,
      { cumulativeApiLevel: true },
    );
    expect(cum26.matches.map((m) => m.id)).toEqual([
      "npm.axios.to.ohos-axios.api26",
    ]);

    // Negative case: equal-apiLevel duplicate records stay ambiguous.
    const duplicated = structuredClone(snapshot);
    const clone = structuredClone(
      duplicated.records.find((r) => r.id === "npm.axios.to.ohos-axios.api26")!,
    );
    clone.id = "npm.axios.to.ohos-axios.api26.dup";
    duplicated.records.push(clone);
    const ambig = queryKnowledge(
      duplicated,
      {
        package: "axios",
        version: "1.21.1",
        target: {
          os: "HarmonyOS",
          release: "7.0.0",
          runtime: "arkts",
          apiLevel: 26,
        },
      },
      asOf,
      { cumulativeApiLevel: true },
    );
    expect(ambig.matches).toHaveLength(0);
    expect(
      ambig.excluded.some((e) => e.reasons.includes("ambiguous-match")),
    ).toBe(true);
  });
});

describe("OHPM full-registry crossref and gap hints", () => {
  it("normalizes repos, classifies licenses/tiers, and covers all 5,311 packages", async () => {
    const mod = (await import(
      // @ts-expect-error untyped ESM script helper module
      "../scripts/build-ohpm-npm-crossref.mjs"
    )) as {
      normalizeRepoKey: (v: string) => string | null;
      classifyLicense: (v: string) => string;
      deriveNpmCandidate: (pkg: {
        name: string;
        org: string | null;
        packageType: string;
      }) => { name: string; rule: string } | null;
      classifyTier: (
        pkg: { name: string; org: string | null; packageType: string },
        lic: string,
      ) => string;
    };
    const {
      normalizeRepoKey,
      classifyLicense,
      deriveNpmCandidate,
      classifyTier,
    } = mod;
    expect(normalizeRepoKey("git+https://github.com/Axios/axios.git")).toBe(
      "github:axios/axios",
    );
    expect(normalizeRepoKey("not-a-url")).toBeNull();
    expect(classifyLicense("Apache-2.0")).toBe("permissive");
    expect(classifyLicense("GPL-3.0")).toBe("copyleft");
    expect(classifyLicense("Proprietary")).toBe("proprietary");
    expect(
      deriveNpmCandidate({
        name: "@ohos/xml_js",
        org: "ohos",
        packageType: "OHPM",
      }),
    ).toEqual({ name: "xml-js", rule: "ohos-scoped-strip" });
    expect(
      classifyTier(
        {
          name: "@cashier_alipay/cashiersdk",
          org: "cashier_alipay",
          packageType: "OHPM",
        },
        "proprietary",
      ),
    ).toBe("commercial-or-platform-sdk");

    const crossref = JSON.parse(
      await readFile("data/catalog/ohpm-npm-crossref.json", "utf8"),
    );
    expect(crossref.summary.totalPackages).toBe(5311);
    expect(crossref.summary.reviewedMappings).toBe(0);
    expect(crossref.entries).toHaveLength(5311);

    const top3000 = JSON.parse(
      await readFile("data/catalog/npm-top3000-index.json", "utf8"),
    );
    expect(top3000.summary.totalPackages).toBe(3000);
    expect(top3000.summary.reviewedMappings).toBe(0);
    expect(top3000.packages).toHaveLength(3000);
    expect(
      top3000.packages.every(
        (p: { reviewState: string }) => p.reviewState === "candidate",
      ),
    ).toBe(true);
  });

  it("matches unknown deps against exact/@ohos/* only and separates runtime vs tooling gaps", async () => {
    const idx = parseOhpmRegistryIndex(
      await readFile("data/catalog/ohpm-registry-index.json", "utf8"),
    );
    const gap = matchUnknownDependenciesInOhpmRegistry(idx, [
      {
        name: "validator",
        section: "dependencies",
        specifier: "^13.0.0",
        availability: "unknown",
      },
      {
        name: "xml-js",
        section: "dependencies",
        specifier: "^1.6.0",
        availability: "unknown",
      },
      {
        name: "vitest",
        section: "devDependencies",
        specifier: "^3.0.0",
        availability: "unknown",
      },
      {
        name: "definitely-nonexistent-pkg-xyz",
        section: "dependencies",
        specifier: "1.0.0",
        availability: "unknown",
      },
      {
        name: "axios",
        section: "dependencies",
        specifier: "^1.0.0",
        availability: "ohpm-release",
      },
    ]);
    expect(gap.totalUnknownRuntimeDeps).toBe(3);
    expect(gap.totalUnknownToolingDeps).toBe(1);
    expect(gap.candidateHits.map((h) => h.packageName)).toContain("validator");
    expect(gap.runtimeGapLeads).toContain("definitely-nonexistent-pkg-xyz");
    expect(gap.toolingGapLeads).toEqual(["vitest"]);
    expect(gap.candidateHits.map((h) => h.packageName)).not.toContain("axios");
    const md = formatUnknownOhpmGapMarkdown(gap);
    expect(md).toContain("Unreviewed");
    expect(md).toContain("definitely\\-nonexistent\\-pkg\\-xyz");
    const mdZh = formatUnknownOhpmGapMarkdown(gap, "zh-CN");
    expect(mdZh).toContain("未审核");
    expect(mdZh).toContain("适配缺口线索");
    expect(mdZh).toContain("definitely\\-nonexistent\\-pkg\\-xyz");
    const emptyGap = {
      totalUnknownRuntimeDeps: 0,
      totalUnknownToolingDeps: 0,
      candidateHits: [],
      runtimeGapLeads: [],
      toolingGapLeads: [],
    };
    expect(formatUnknownOhpmGapMarkdown(emptyGap, "en")).toContain("none");
    expect(formatUnknownOhpmGapMarkdown(emptyGap, "zh-CN")).toContain(
      "未在 OHPM 索引中找到未知依赖的未审核候选",
    );
  });

  it("statically inspects oh_modules without executing package code", async () => {
    const dir = await mkdtemp(join(tmpdir(), "arkcompat-ohmod-"));
    tempDirs.push(dir);
    const pkgDir = join(dir, "demo-pkg");
    await mkdir(pkgDir, { recursive: true });
    await writeFile(
      join(pkgDir, "oh-package.json5"),
      '{ name: "demo-pkg", version: "1.0.0", license: "MIT", main: "index.js" }\n',
    );
    await writeFile(
      join(pkgDir, "index.js"),
      'const fs = require("node:fs");\nwindow.alert("x");\n',
    );
    const outFile = join(dir, "static.json");
    execFileSync(
      process.execPath,
      ["scripts/inspect-oh-modules.mjs", dir, "--out", outFile],
      { encoding: "utf8" },
    );
    const parsed = JSON.parse(await readFile(outFile, "utf8")) as {
      packages: {
        name: string;
        hasTypes: boolean;
        hasRootIndexJs: boolean;
        nodeImports: string[];
        domHints: string[];
      }[];
    };
    const [result] = parsed.packages;
    expect(result?.name).toBe("demo-pkg");
    expect(result?.hasTypes).toBe(false);
    expect(result?.hasRootIndexJs).toBe(true);
    expect(result?.nodeImports).toEqual(["node:fs"]);
    expect(result?.domHints).toEqual(["window"]);
  });
});
