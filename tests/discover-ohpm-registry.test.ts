import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

const script = "scripts/discover-ohpm-registry.mjs";
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

it("rejects invalid CLI flags cleanly", () => {
  const res = spawnSync(process.execPath, [script, "--concurrency", "99"], {
    encoding: "utf8",
  });
  expect(res.status).not.toBe(0);
  expect(res.stderr).toContain("--concurrency must be an integer");
});

it("discovers offline OHPM fixtures via BFS dependencies, dependents, GitCode probes, crosslinks, and resume", async () => {
  const dir = await mkdtemp(join(tmpdir(), "arkcompat-ohpm-bfs-"));
  tempDirs.push(dir);
  await mkdir(join(dir, "ohpm"), { recursive: true });

  await writeFile(
    join(dir, "ohpm", "@ohos__axios.json"),
    JSON.stringify({
      code: 200,
      body: {
        name: "@ohos/axios",
        org: "ohos",
        packageType: "OHPM",
        version: "2.2.15",
        license: "MIT",
        repository: "git+https://gitcode.com/CPF-ApplicationTPC/ohos_axios.git",
        publishTime: 1700000000000,
        downloads: 1000,
        likes: 10,
        popularity: 500,
        keywords: ["http", "axios"],
        dependencies: { rows: ["@ohos/httpclient"] },
        dependent: { total: 2, rows: ["@community/wrapper"] },
      },
    }),
  );

  await writeFile(
    join(dir, "ohpm", "@ohos__httpclient.json"),
    JSON.stringify({
      code: 200,
      body: {
        name: "@ohos/httpclient",
        org: "ohos",
        packageType: "OHPM",
        version: "2.0.0",
        license: { type: "Apache-2.0" },
        downloads: 500,
        likes: 5,
        dependencies: { rows: [] },
        dependent: { total: 1, rows: ["@ohos/axios"] },
      },
    }),
  );

  await writeFile(
    join(dir, "ohpm", "@community__wrapper.json"),
    JSON.stringify({
      code: 200,
      body: {
        name: "@community/wrapper",
        version: "1.0.0",
        license: "MIT",
        devDependencies: { rows: [{ name: "dayjs" }] },
        dependent: { total: 0, rows: [] },
      },
    }),
  );

  await writeFile(
    join(dir, "ohpm", "dayjs.json"),
    JSON.stringify({
      code: 200,
      body: {
        name: "dayjs",
        version: "1.11.13",
        license: "MIT",
        downloads: 250,
      },
    }),
  );

  await writeFile(
    join(dir, "ohpm", "htmlparser2.json"),
    JSON.stringify({
      code: 200,
      body: {
        name: "htmlparser2",
        version: "8.0.0",
        license: "MIT",
      },
    }),
  );

  await writeFile(
    join(dir, "ohpm", "missing-stub.json"),
    JSON.stringify({ code: 200, body: "success" }),
  );

  const arraySeed = join(dir, "seeds.json");
  const gitcodeSeed = join(dir, "gitcode.json");
  const outPath = join(dir, "out.json");
  const crossPath = join(dir, "cross.json");
  const existingSeeds = join(dir, "existing-seeds.json");

  await writeFile(
    arraySeed,
    JSON.stringify(["@ohos/axios", "missing-stub", "../unsafe"]),
  );
  await writeFile(
    gitcodeSeed,
    JSON.stringify({
      "CPF-ApplicationTPC": ["htmlparser2", "chromium_ignored"],
    }),
  );
  await writeFile(
    existingSeeds,
    JSON.stringify({
      packages: [{ npm: "axios", ohpmCandidates: ["@ohos/axios"] }],
    }),
  );

  execFileSync(
    process.execPath,
    [
      script,
      "--seed",
      arraySeed,
      "--seed",
      gitcodeSeed,
      "--offline-dir",
      dir,
      "--output",
      outPath,
      "--cross-link-out",
      crossPath,
      "--existing-seeds",
      existingSeeds,
      "--concurrency",
      "6",
      "--observed-at",
      "2026-12-19T00:00:00.000Z",
    ],
    { encoding: "utf8" },
  );

  const index = JSON.parse(await readFile(outPath, "utf8")) as {
    schemaVersion: string;
    mode: string;
    summary: {
      totalDiscovered: number;
      totalVisited: number;
      reviewedMappings: number;
      scopedCount: number;
      unscopedCount: number;
    };
    packages: { name: string; reviewState: string }[];
  };

  expect(index.schemaVersion).toBe("0.1.0");
  expect(index.mode).toBe("offline-fixtures");
  expect(index.summary.totalDiscovered).toBe(5);
  expect(index.summary.reviewedMappings).toBe(0);
  expect(index.summary.scopedCount).toBe(3);
  expect(index.summary.unscopedCount).toBe(2);
  expect(index.packages.map((p) => p.name)).toEqual([
    "@community/wrapper",
    "@ohos/axios",
    "@ohos/httpclient",
    "dayjs",
    "htmlparser2",
  ]);
  expect(index.packages.every((p) => p.reviewState === "candidate")).toBe(true);

  const cross = JSON.parse(await readFile(crossPath, "utf8")) as {
    npm: string;
    alreadyInSeeds: boolean;
  }[];
  expect(cross.find((c) => c.npm === "axios")?.alreadyInSeeds).toBe(true);
  expect(cross.find((c) => c.npm === "dayjs")?.alreadyInSeeds).toBe(false);

  const resumedOut = join(dir, "resumed.json");
  execFileSync(
    process.execPath,
    [
      script,
      "--seed",
      arraySeed,
      "--resume",
      outPath,
      "--offline-dir",
      dir,
      "--output",
      resumedOut,
      "--observed-at",
      "2026-12-19T00:00:00.000Z",
    ],
    { encoding: "utf8" },
  );
  const resumed = JSON.parse(await readFile(resumedOut, "utf8")) as {
    summary: { totalDiscovered: number; totalVisited: number };
  };
  expect(resumed.summary.totalDiscovered).toBe(5);
  expect(resumed.summary.totalVisited).toBeLessThan(index.summary.totalVisited);
});

it("keeps checked-in full OHPM registry index candidate-only and internally consistent", async () => {
  const raw = JSON.parse(
    await readFile("data/catalog/ohpm-registry-index.json", "utf8"),
  ) as {
    summary: {
      totalDiscovered: number;
      reviewedMappings: number;
      scopedCount: number;
      unscopedCount: number;
    };
    packages: { name: string; reviewState: string }[];
  };
  expect(raw.summary.totalDiscovered).toBe(raw.packages.length);
  expect(raw.summary.totalDiscovered).toBeGreaterThanOrEqual(5000);
  expect(raw.summary.reviewedMappings).toBe(0);
  expect(raw.summary.scopedCount + raw.summary.unscopedCount).toBe(
    raw.summary.totalDiscovered,
  );
  expect(raw.packages.every((p) => p.reviewState === "candidate")).toBe(true);
});
