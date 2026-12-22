import { readFile } from "node:fs/promises";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { evaluateApiRules, scanProject } from "@arkcompat/core";
import type { ApiRuleResultV2 } from "../packages/core/src/api-rules.js";

const rulesText = await readFile(
  "fixtures/developer/legacy-data/harmonyos-6.0-api20-rules.json",
  "utf8",
);
const roots: string[] = [];

async function makeSourceFixture(source: string) {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-api-matrix-"));
  roots.push(root);
  await writeFile(join(root, "package.json"), "{}");
  await writeFile(join(root, "main.ts"), source);
  return root;
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});

const sampleSource = [
  'import * as fs from "node:fs";',
  'import { customCall } from "unmapped-lib";',
  "// fs.unlinkSync('commented-out');",
  "function shadowed(fs: { readFileSync: (p: string) => void }) {",
  '  fs.readFileSync("local-shadow");',
  "}",
  'fs.readFileSync("real-call");',
  'fetch("https://example.invalid");',
  "customCall();",
].join("\n");

it("applies API 20+ rules consistently on both API 20 and API 26 while excluding comments and shadowed params", async () => {
  const root = await makeSourceFixture(sampleSource);
  const api20 = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 20,
    }),
    rulesText,
  ).results as ApiRuleResultV2[];
  const api26 = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "7.0.0",
      runtime: "arkts",
      apiLevel: 26,
    }),
    rulesText,
  ).results as ApiRuleResultV2[];

  const summarize = (results: ApiRuleResultV2[]) =>
    results.map((r) => ({
      module: r.usage.module,
      path: r.usage.path,
      status: r.status,
      ruleId: r.status === "unknown" ? r.reason : r.ruleId,
    }));

  const expected = [
    {
      module: "node:fs",
      path: ["*", "readFileSync"],
      status: "incompatible",
      ruleId: "arkts.node-fs-builtin",
    },
    {
      module: "globalThis",
      path: ["fetch"],
      status: "conditional",
      ruleId: "arkts.global-fetch",
    },
    {
      module: "unmapped-lib",
      path: ["customCall"],
      status: "unknown",
      ruleId: "no-exact-rule",
    },
  ];
  expect(summarize(api20)).toEqual(expected);
  expect(summarize(api26)).toEqual(expected);
});

it("keeps calls unknown below minApiLevel (API 19) or when apiLevel is omitted", async () => {
  const root = await makeSourceFixture(
    'import * as fs from "node:fs"; fs.readFileSync("a");',
  );
  const api19 = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 19,
    }),
    rulesText,
  ).results as ApiRuleResultV2[];
  const missing = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
    }),
    rulesText,
  ).results as ApiRuleResultV2[];

  expect(api19[0]).toMatchObject({
    status: "unknown",
    reason: "no-exact-rule",
  });
  expect(missing[0]).toMatchObject({
    status: "unknown",
    reason: "missing-api-level",
  });
});

it("isolates arkts vs arkweb rules for identical source code", async () => {
  const root = await makeSourceFixture('fetch("https://example.invalid");');
  const arkts = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "7.0.0",
      runtime: "arkts",
      apiLevel: 26,
    }),
    rulesText,
  ).results as ApiRuleResultV2[];
  const arkweb = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "7.0.0",
      runtime: "arkweb",
      apiLevel: 26,
    }),
    rulesText,
  ).results as ApiRuleResultV2[];

  expect(arkts[0]).toMatchObject({
    status: "conditional",
    ruleId: "arkts.global-fetch",
    severity: "medium",
  });
  expect(arkweb[0]).toMatchObject({
    status: "conditional",
    ruleId: "arkweb.global-fetch-permission",
    severity: "low",
  });
});

it("respects maxApiLevel upper boundary when evaluating version-scoped rules", async () => {
  const root = await makeSourceFixture(
    'import { legacyFn } from "demo-sdk"; legacyFn();',
  );
  const scopedSnapshot = JSON.stringify({
    schemaVersion: "0.2.0",
    snapshotId: "synthetic-max-api-test",
    generatedAt: "2026-12-19T00:00:00Z",
    rules: [
      {
        id: "arkts.demo-legacy-only-api20-25",
        selector: {
          module: "demo-sdk",
          path: ["*"],
          kind: "call",
          pathMatch: "module",
        },
        profile: {
          releaseRange: ">=6.0.0",
          runtime: "arkts",
          minApiLevel: 20,
          maxApiLevel: 25,
        },
        classification: "conditional",
        severity: "low",
        priority: 50,
        rationale: "Synthetic test rule bounded to API 20-25.",
        recommendedAction: "Test only.",
        source: {
          url: "https://example.invalid/spec",
          revision: "synthetic-test",
        },
      },
    ],
  });

  const at25 = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "6.0.0",
      runtime: "arkts",
      apiLevel: 25,
    }),
    scopedSnapshot,
  ).results as ApiRuleResultV2[];
  const at26 = evaluateApiRules(
    await scanProject(root, {
      os: "HarmonyOS",
      release: "7.0.0",
      runtime: "arkts",
      apiLevel: 26,
    }),
    scopedSnapshot,
  ).results as ApiRuleResultV2[];

  expect(at25[0]).toMatchObject({
    status: "conditional",
    ruleId: "arkts.demo-legacy-only-api20-25",
  });
  expect(at26[0]).toMatchObject({
    status: "unknown",
    reason: "no-exact-rule",
  });
});
