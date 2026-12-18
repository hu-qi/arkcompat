import { mkdtemp, rm, writeFile } from "node:fs/promises";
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

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});

it("scans a valid lockfile larger than 1 MiB (e.g. dayjs-sized) within the 8 MiB lockfile limit", async () => {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-lock-limit-"));
  roots.push(root);
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "big-lock", dependencies: { dep: "1.0.0" } }),
  );
  // Valid npm v3 lockfile padded past 1.5 MiB with harmless whitespace.
  const lockObj = {
    name: "big-lock",
    lockfileVersion: 3,
    packages: {
      "": { name: "big-lock", dependencies: { dep: "1.0.0" } },
      "node_modules/dep": { version: "1.0.0" },
    },
  };
  const lockText = JSON.stringify(lockObj) + " ".repeat(1_600_000);
  await writeFile(join(root, "package-lock.json"), lockText);

  const report = await scanProject(root, target);
  expect(report.coverage.dependencyGraph).toBe("npm-lockfile-partial");
  expect(report.dependencyGraph.nodes.map((n) => n.name)).toContain("dep");
});

it("still rejects lockfiles larger than 8 MiB and source files larger than 1 MiB", async () => {
  const bigLockRoot = await mkdtemp(join(tmpdir(), "arkcompat-lock-over-"));
  roots.push(bigLockRoot);
  await writeFile(join(bigLockRoot, "package.json"), "{}");
  await writeFile(
    join(bigLockRoot, "package-lock.json"),
    " ".repeat(8 * 1024 * 1024 + 1),
  );
  await expect(scanProject(bigLockRoot, target)).rejects.toThrow(
    /package-lock\.json/,
  );

  const bigSrcRoot = await mkdtemp(join(tmpdir(), "arkcompat-src-over-"));
  roots.push(bigSrcRoot);
  await writeFile(join(bigSrcRoot, "package.json"), "{}");
  await writeFile(join(bigSrcRoot, "main.ts"), " ".repeat(1024 * 1024 + 1));
  await expect(scanProject(bigSrcRoot, target)).rejects.toThrow(/main\.ts/);
});
