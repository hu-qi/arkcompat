import type { KnowledgeSnapshot } from "@arkcompat/contracts";
import { spawnSync } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  exportKnowledge,
  importKnowledge,
} from "../packages/knowledge/src/index.js";

const script = resolve("scripts/verify-data-snapshots.mjs");
const roots: string[] = [];
const knowledge = "data/knowledge/package-compatibility.json";
const rules = "data/rules/harmonyos-api-rules.json";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-data-gate-"));
  roots.push(root);
  await cp("data", join(root, "data"), { recursive: true });
  return root;
}

function run(root: string) {
  return spawnSync(process.execPath, [script, root], {
    encoding: "utf8",
    timeout: 15_000,
  });
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

it("validates unified data/rules and data/knowledge schemas and canonical export", async () => {
  const root = await fixture();
  const first = run(root);
  const second = run(root);
  expect({
    status: first.status,
    stable: first.stdout === second.stdout,
    summary: JSON.parse(first.stdout),
  }).toMatchObject({
    status: 0,
    stable: true,
    summary: {
      assessment: "schema-and-provenance-validated",
      snapshots: 2,
    },
  });
  const parsed = JSON.parse(first.stdout) as {
    reviewedMappings: number;
    checks: { kind: string; count: number; canonicalRoundTrip?: boolean }[];
  };
  expect(parsed.reviewedMappings).toBeGreaterThan(0);
  expect(
    parsed.checks.find((c) => c.kind === "rules")?.count,
  ).toBeGreaterThanOrEqual(1000);
  expect(
    parsed.checks.find((c) => c.kind === "knowledge")?.canonicalRoundTrip,
  ).toBe(true);
});

it("allows adding valid reviewed knowledge records without a frozen hash manifest", async () => {
  const root = await fixture();
  const data = JSON.parse(
    await readFile(join(root, knowledge), "utf8"),
  ) as KnowledgeSnapshot;
  const clone = structuredClone(data.records[0]!);
  clone.id = "npm.axios.to.ohos-axios.api21";
  clone.profile.apiLevel = 21;
  data.records.push(clone);
  await writeFile(
    join(root, knowledge),
    exportKnowledge(importKnowledge(JSON.stringify(data))),
  );
  const result = run(root);
  expect(result.status).toBe(0);
  const summary = JSON.parse(result.stdout) as { reviewedMappings: number };
  expect(summary.reviewedMappings).toBeGreaterThan(0);
});

it("rejects missing knowledge provenance and malformed rules", async () => {
  const root = await fixture();
  const data = JSON.parse(
    await readFile(join(root, knowledge), "utf8"),
  ) as KnowledgeSnapshot;
  data.records[0]!.provenance = [];
  await writeFile(join(root, knowledge), JSON.stringify(data));
  const res1 = run(root);
  expect({ status: res1.status, error: res1.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Invalid knowledge metadata"),
  });

  const root2 = await fixture();
  await writeFile(join(root2, rules), "{not-json");
  const res2 = run(root2);
  expect(res2.status).toBe(1);
});

it.skipIf(process.platform === "win32")(
  "rejects symlinked data files and nested directories",
  async () => {
    const root = await fixture();
    await mkdir(join(root, "data/rules/nested"), { recursive: true });
    const res1 = run(root);
    expect(res1.status).toBe(1);
    expect(res1.stderr).toContain("nested directories");

    const root2 = await fixture();
    await rm(join(root2, knowledge));
    await symlink(join(root2, rules), join(root2, knowledge));
    const res2 = run(root2);
    expect(res2.status).toBe(1);
  },
);
