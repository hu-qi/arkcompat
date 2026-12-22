import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

const script = "scripts/collect-ohpm-catalog.mjs";
const roots: string[] = [];
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});

it.each([
  "",
  "../evil",
  "HTTP://bad",
  "UPPERCASE",
  "a/b/c",
  "@scope/",
  "pkg name with space",
])("rejects unsafe or invalid package names: %s", async (badName) => {
  const dir = await mkdtemp(join(tmpdir(), "arkcompat-catalog-bad-"));
  roots.push(dir);
  const input = join(dir, "seed.json");
  const output = join(dir, "out.json");
  await writeFile(
    input,
    JSON.stringify({
      packages: [{ npm: badName, category: "test", ohpmCandidates: [] }],
    }),
  );
  const res = spawnSync(
    process.execPath,
    [script, "--input", input, "--output", output, "--offline-dir", dir],
    { encoding: "utf8" },
  );
  expect(res.status).not.toBe(0);
  expect(res.stderr).toContain("Invalid package name");
});

it("builds deterministic offline catalog and never labels missing OHPM as missing-port or verified", async () => {
  const dir = await mkdtemp(join(tmpdir(), "arkcompat-catalog-"));
  roots.push(dir);
  await mkdir(join(dir, "npm"), { recursive: true });
  await mkdir(join(dir, "ohpm"), { recursive: true });

  await writeFile(
    join(dir, "npm", "axios.json"),
    JSON.stringify({
      name: "axios",
      version: "1.22.0",
      license: "MIT",
      repository: { url: "git+https://github.com/axios/axios.git" },
    }),
  );
  await writeFile(
    join(dir, "ohpm", "@ohos__axios.json"),
    JSON.stringify({
      code: 200,
      body: {
        name: "@ohos/axios",
        version: "2.2.15",
        license: "MIT",
        publishTime: 1787738598589,
        downloads: 12345,
        likes: 335,
        popularity: 11055,
        repository: "https://gitcode.com/CPF-ApplicationTPC/ohos_axios.git",
      },
    }),
  );
  // OHPM returns { code: 200, body: "success" } for nonexistent packages.
  await writeFile(
    join(dir, "npm", "nonexistent-lib.json"),
    JSON.stringify({
      name: "nonexistent-lib",
      version: "1.0.0",
      license: "ISC",
    }),
  );
  await writeFile(
    join(dir, "ohpm", "@ohos__nonexistent-lib.json"),
    JSON.stringify({ code: 200, body: "success" }),
  );

  const input = join(dir, "seed.json");
  const output = join(dir, "out.json");
  await writeFile(
    input,
    JSON.stringify({
      packages: [
        {
          npm: "nonexistent-lib",
          category: "utility",
          ohpmCandidates: ["@ohos/nonexistent-lib"],
        },
        { npm: "axios", category: "http", ohpmCandidates: ["@ohos/axios"] },
        { npm: "axios", category: "http", ohpmCandidates: ["@ohos/axios"] },
      ],
    }),
  );

  execFileSync(
    process.execPath,
    [
      script,
      "--input",
      input,
      "--output",
      output,
      "--offline-dir",
      dir,
      "--observed-at",
      "2026-12-19T00:00:00Z",
    ],
    { encoding: "utf8" },
  );

  const catalog = JSON.parse(await readFile(output, "utf8")) as {
    summary: {
      totalSeeds: number;
      npmObserved: number;
      npmNotFound: number;
      ohpmCandidateObserved: number;
      noSameNameOhpmObserved: number;
      lookupErrors: number;
      reviewedMappings: number;
      categories: Record<string, object>;
    };
    entries: {
      classification: string;
      reviewState: string;
      npm: { repository: string | null };
      ohpmCandidates: { version: string | null; status: string }[];
    }[];
  };

  expect(catalog.summary).toEqual({
    totalSeeds: 2,
    npmObserved: 2,
    npmNotFound: 0,
    ohpmCandidateObserved: 1,
    noSameNameOhpmObserved: 1,
    lookupErrors: 0,
    reviewedMappings: 0,
    categories: {
      http: {
        total: 1,
        ohpmCandidateObserved: 1,
        noSameNameOhpmObserved: 0,
        lookupError: 0,
      },
      utility: {
        total: 1,
        ohpmCandidateObserved: 0,
        noSameNameOhpmObserved: 1,
        lookupError: 0,
      },
    },
  });
  expect(catalog.entries[0]?.classification).toBe("ohpm-release-candidate");
  expect(catalog.entries[0]?.reviewState).toBe("candidate");
  expect(catalog.entries[0]?.npm.repository).toBe(
    "https://github.com/axios/axios",
  );
  expect(catalog.entries[0]?.ohpmCandidates[0]?.version).toBe("2.2.15");
  expect(catalog.entries[1]?.classification).toBe("no-same-name-ohpm-observed");
  expect(catalog.entries[1]?.ohpmCandidates[0]?.status).toBe("not-found");
});

it("keeps checked-in OHPM/npm sample index strictly candidate-only with honest counts", async () => {
  const raw = JSON.parse(
    await readFile(
      "fixtures/developer/legacy-data/ohpm-npm-sample-index.json",
      "utf8",
    ),
  ) as {
    summary: {
      totalSeeds: number;
      reviewedMappings: number;
      ohpmCandidateObserved: number;
      noSameNameOhpmObserved: number;
      lookupErrors: number;
    };
    entries: { reviewState: string; classification: string }[];
  };
  expect(raw.summary.totalSeeds).toBe(raw.entries.length);
  expect(raw.summary.totalSeeds).toBeGreaterThanOrEqual(200);
  expect(raw.summary.reviewedMappings).toBe(0);
  expect(raw.entries.every((e) => e.reviewState === "candidate")).toBe(true);
  expect(
    raw.entries.every(
      (e) =>
        e.classification === "ohpm-release-candidate" ||
        e.classification === "no-same-name-ohpm-observed" ||
        e.classification === "lookup-error",
    ),
  ).toBe(true);
  expect(
    raw.summary.ohpmCandidateObserved +
      raw.summary.noSameNameOhpmObserved +
      raw.summary.lookupErrors,
  ).toBe(raw.summary.totalSeeds);
});
