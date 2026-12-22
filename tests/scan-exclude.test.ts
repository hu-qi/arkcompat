import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { scanProject } from "@arkcompat/core";

const target = {
  os: "HarmonyOS" as const,
  release: "7.0.0",
  runtime: "arkts" as const,
  apiLevel: 26,
};
const roots: string[] = [];

async function makeProject() {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-exclude-"));
  roots.push(root);
  await mkdir(join(root, "src"), { recursive: true });
  await mkdir(join(root, "tests"), { recursive: true });
  await mkdir(join(root, "scripts"), { recursive: true });
  await mkdir(join(root, "packages", "a", "test"), { recursive: true });
  await mkdir(join(root, "packages", "b", "test"), { recursive: true });
  await writeFile(join(root, "package.json"), "{}");
  await writeFile(
    join(root, "src", "app.ts"),
    'export function ok() { return "clean"; }',
  );
  await writeFile(
    join(root, "tests", "unit.test.ts"),
    'import * as fs from "node:fs"; fs.readFileSync("x");',
  );
  await writeFile(
    join(root, "scripts", "build.ts"),
    'import * as cp from "node:child_process"; cp.execSync("ls");',
  );
  await writeFile(
    join(root, "packages", "a", "test", "a.test.ts"),
    'import * as fs from "node:fs"; fs.readFileSync("a");',
  );
  await writeFile(
    join(root, "packages", "b", "test", "b.test.ts"),
    'import * as fs from "node:fs"; fs.readFileSync("b");',
  );
  return root;
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});

it("excludes segment names and explicit relative prefixes while recording limitations", async () => {
  const root = await makeProject();
  const full = await scanProject(root, target);
  expect(full.coverage.sourceFiles).toBe(5);

  const filtered = await scanProject(root, target, {
    exclude: ["tests", "scripts/", "packages/a/test"],
  });
  expect(filtered.coverage.sourceFiles).toBe(2);
  expect(filtered.apiUsages.map((u) => u.location.path)).toEqual([
    "packages/b/test/b.test.ts",
  ]);
  expect(
    filtered.coverage.limitations
      .filter((l) => l.code === "user-excluded-path-not-analyzed")
      .map((l) => l.path),
  ).toEqual(["packages/a/test", "scripts", "tests"]);
});

it.each(["", "../secret", "/absolute", "a\\b", "tests/*", "src/./nested"])(
  "rejects invalid exclude pattern: %s",
  async (pattern) => {
    const root = await makeProject();
    await expect(
      scanProject(root, target, { exclude: [pattern] }),
    ).rejects.toThrow(/Invalid exclude pattern/);
  },
);

it("rejects more than 32 exclude patterns", async () => {
  const root = await makeProject();
  const patterns = Array.from({ length: 33 }, (_, i) => `dir${i}`);
  await expect(
    scanProject(root, target, { exclude: patterns }),
  ).rejects.toThrow(/at most 32 patterns/);
});

it("supports repeatable and comma-separated --exclude across CLI scan, api-rules, and assess", async () => {
  const root = await makeProject();
  const assessFiltered = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "assess",
      root,
      "--runtime",
      "arkts",
      "--release",
      "7.0.0",
      "--api-level",
      "26",
      "--rules",
      "fixtures/developer/legacy-data/harmonyos-6.0-api20-rules.json",
      "--exclude",
      "tests,scripts",
      "--exclude",
      "packages/a/test",
      "--exclude",
      "packages/b/test",
      "--format",
      "json",
    ],
    { encoding: "utf8" },
  );
  const parsedAssess = JSON.parse(assessFiltered) as {
    summary: { apis: { total: number; incompatible: number } };
    limitations: { code: string }[];
  };
  expect(parsedAssess.summary.apis.total).toBe(0);
  expect(parsedAssess.summary.apis.incompatible).toBe(0);
  expect(
    parsedAssess.limitations.filter(
      (l) => l.code === "user-excluded-path-not-analyzed",
    ),
  ).toHaveLength(4);

  const apiRulesFiltered = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "apps/cli/dist/index.js",
        "api-rules",
        root,
        "--runtime",
        "arkts",
        "--release",
        "7.0.0",
        "--api-level",
        "26",
        "--rules",
        "fixtures/developer/legacy-data/harmonyos-6.0-api20-rules.json",
        "--exclude",
        "tests,scripts,test",
      ],
      { encoding: "utf8" },
    ),
  ) as { counts: { observed: number } };
  expect(apiRulesFiltered.counts.observed).toBe(0);

  const emptyExclude = spawnSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      root,
      "--runtime",
      "arkts",
      "--release",
      "7.0.0",
      "--exclude",
      "",
    ],
    { encoding: "utf8" },
  );
  expect(emptyExclude.status).toBe(1);
});
