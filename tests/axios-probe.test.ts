import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const dir = "spikes/harmony-runtime/axios";
it("refuses a mismatched Axios browser bundle before loading it", () => {
  const r = spawnSync(
    process.execPath,
    [dir + "/reference.mjs", dir + "/negative.ets"],
    { encoding: "utf8", timeout: 10000 },
  );
  expect(r.status).toBe(1);
  expect(r.stderr).toContain("Unexpected Axios bundle digest");
  expect(r.stdout).toBe("");
});
it("binds both cancellation builds and the offline adapter to their observed sources", () => {
  const record = JSON.parse(
    readFileSync("docs/evidence/axios-api20-build-2026-12-13.json", "utf8"),
  );
  for (const name of [
    "negative.ets",
    "positive.ets",
    "transport.ets",
    "reference.mjs",
    "npm-check.ts.txt",
  ]) {
    expect(
      createHash("sha256")
        .update(readFileSync(dir + "/" + name))
        .digest("hex"),
    ).toBe(record.sources[name]);
  }
  expect(record.cancelToken.diagnostic).toContain(
    "'cancelToken' does not exist",
  );
  expect(record.signal.targetApi).toBe(20);
  expect(record.transport.targetApi).toBe(20);
  expect(record.deviceExecuted).toBe(false);
});
