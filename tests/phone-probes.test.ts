import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const dir = "spikes/harmony-runtime/";
function read(path: string) {
  return JSON.parse(readFileSync(path, "utf8"));
}
it("checks physical phone outputs separately from the API 20 build target", () => {
  const report = read("docs/evidence/phone-api26-2026-12-13.json");
  expect(report.device.apiLevel).toBe(26);
  expect(report.targetApiLevel).toBe(20);
  const dates = read(dir + "dayjs/expected.json");
  const events = read("docs/evidence/axios-api20-build-2026-12-13.json").npm
    .offlineEvents;
  const vectors = read(dir + "crypto/expected.json");
  expect([dates.length, events.length, vectors.length]).toEqual([9, 11, 20]);
  const expected: Record<string, string[]> = {
    "dayjs-1.11.13": dates,
    "dayjs-1.11.23": dates,
    axios: events,
    crypto: vectors,
    iab: ["rejected"],
    zod: ["pass"],
  };
  expect(Object.keys(report.runs).sort()).toEqual(Object.keys(expected).sort());
  const builds = new Set<string>();
  for (const [id, values] of Object.entries(expected)) {
    const run = report.runs[id];
    expect(run.output).toEqual(values);
    expect(run.signedHapSha256).toMatch(/^[a-f0-9]{64}$/);
    builds.add(run.signedHapSha256);
    expect(Object.keys(run.sources).length).toBeGreaterThan(0);
    for (const [path, hash] of Object.entries(run.sources)) {
      expect(
        createHash("sha256")
          .update(readFileSync(dir + path))
          .digest("hex"),
      ).toBe(hash);
    }
  }
  expect(builds.size).toBe(6);
});
