import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const dir = "spikes/harmony-runtime/iab/encode/";
const digest = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

it("refuses unpinned npm input before running the offline encoder", () => {
  const run = spawnSync(process.execPath, [dir + "reference.mjs"], {
    input: "invalid archive",
    encoding: "utf8",
    timeout: 10000,
  });
  expect(run.status).toBe(1);
  expect(run.stderr).toContain("Unexpected IAB archive");
  expect(run.stdout).toBe("");
});

it("pins the missing-list rejection and both embedded-list encoding controls", () => {
  const read = (name: string) =>
    JSON.parse(
      readFileSync("docs/evidence/iab-" + name + "-2026-12-13.json", "utf8"),
    );
  const upstream = read("upstream");
  const observed = read("encoding");
  expect(observed.archiveSha256).toBe(upstream.npm.archiveSha256);
  expect(observed.harSha256).toBe(upstream.build.harSha256);
  expect(observed.gitcodeCommit).toBe(upstream.commit);
  for (const file of ["Index.ets", "Cases.ets", "reference.mjs"])
    expect(observed.sources[file]).toBe(digest(dir + file));
  expect(observed.node.missingList).toBe("EncodingError");
  expect(observed.node.roundTrips).toEqual([
    {
      ready: true,
      vendor: "Test vendor",
      listVersion: 42,
      purpose: false,
      consent: false,
      encodedSha256:
        "c762abb2fe47ecf289c2ca9e0c97d6aeb89560b3cd384248982dccd98a540013",
    },
    {
      ready: true,
      vendor: "Test vendor",
      listVersion: 42,
      purpose: true,
      consent: true,
      encodedSha256:
        "66e0f5aff3db23e6a81e08469d2b8824d4d7472a170c56eab44e02fcfca91ea4",
    },
  ]);
  expect(observed.build).toMatchObject({
    minimumApi: 20,
    targetApi: 20,
    signedHapSha256:
      "60be5cb5e185479bb0fdfc9016be45cbc8f2ea8da0d53f19685770e5b3a71e36",
  });
  expect(observed.phone).toMatchObject({
    apiLevel: 26,
    missingList: observed.node.missingList,
    roundTrips: observed.node.roundTrips,
  });
});
