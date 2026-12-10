import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

const roots: string[] = [];
const manifest = "docs/evidence/engineering-delivery-2026-11-29/manifest.json";
type Receipt = {
  scope: string;
  formalAcceptanceClaim: boolean;
  groups: { id: string; complete: boolean; evidence: string[] }[];
  evidence: { path: string; sha256: string }[];
  runtimeBindings: { path: string; object: string }[];
};
async function run(update?: (receipt: Receipt) => void) {
  const receipt = JSON.parse(await readFile(manifest, "utf8")) as Receipt;
  if (update) update(receipt);
  const root = await mkdtemp(join(tmpdir(), "arkcompat-engineering-receipt-"));
  roots.push(root);
  const path = join(root, "receipt.json");
  await writeFile(path, JSON.stringify(receipt));
  return spawnSync(
    process.execPath,
    ["scripts/verify-engineering-delivery.mjs", path],
    {
      encoding: "utf8",
      timeout: 10000,
    },
  );
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});
it("reports engineering completion only when all groups and pinned evidence match", async () => {
  const r = await run();
  expect({ status: r.status, result: JSON.parse(r.stdout) }).toMatchObject({
    status: 0,
    result: {
      scope: "engineering-delivery",
      completed: 8,
      total: 8,
      percent: 100,
      formalAcceptanceClaim: false,
    },
  });
});
it("rejects an incomplete engineering group", async () => {
  const r = await run((d) => {
    d.groups[0]!.complete = false;
  });
  expect({ status: r.status, error: r.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Incomplete engineering groups"),
  });
});
it("rejects duplicate IDs that hide a missing group", async () => {
  const r = await run((d) => {
    d.groups[7]!.id = "E1";
  });
  expect({ status: r.status, error: r.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Incomplete engineering groups"),
  });
});
it("rejects drift in retained evidence", async () => {
  const r = await run((d) => {
    d.evidence[0]!.sha256 = "0".repeat(64);
  });
  expect({ status: r.status, error: r.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Evidence digest mismatch"),
  });
});
it("rejects evidence paths outside the trusted checkout", async () => {
  const r = await run((d) => {
    d.evidence[0]!.path = "../private.json";
  });
  expect({ status: r.status, error: r.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Unsafe evidence path"),
  });
});
it("rejects formal acceptance claims in an engineering receipt", async () => {
  const r = await run((d) => {
    d.formalAcceptanceClaim = true;
  });
  expect({ status: r.status, error: r.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Engineering scope required"),
  });
});
it("rejects reuse of host evidence against different runtime source", async () => {
  const r = await run((d) => {
    d.runtimeBindings[0]!.object = "0".repeat(40);
  });
  expect({ status: r.status, error: r.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Runtime source differs"),
  });
});
it("rejects an unpinned group reference", async () => {
  const r = await run((d) => {
    d.groups[0]!.evidence = ["missing-proof.json"];
  });
  expect({ status: r.status, error: r.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Unpinned group evidence"),
  });
});
