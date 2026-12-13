import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const dir = "spikes/harmony-runtime/iab/codec/";
it("rejects an unpinned IAB archive before extraction", () => {
  const result = spawnSync(process.execPath, [dir + "reference.mjs"], {
    input: "not a tarball",
    encoding: "utf8",
    timeout: 10000,
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Unexpected IAB archive");
  expect(result.stdout).toBe("");
});

it("compares decoded fields and preserves distinct unknown-segment errors", () => {
  const evidence = JSON.parse(
    readFileSync("docs/evidence/iab-codec-2026-12-13.json", "utf8"),
  );
  for (const source of ["Index.ets", "Cases.ets", "reference.mjs"]) {
    expect(
      createHash("sha256")
        .update(readFileSync(dir + source))
        .digest("hex"),
    ).toBe(evidence.sources[source]);
  }
  for (const results of [evidence.node.output, evidence.phone.output]) {
    expect(results).toHaveLength(6);
    expect(results.slice(0, 2)).toEqual([
      "2|42|7|EN|42|4|true|US|true|false|true|false|true",
      "2|101|7|FR|42|4|true|FR|false|true|false|true|false",
    ]);
    expect(results[2]).toBe("DecodingError");
    expect(results.slice(4)).toEqual(["DecodingError", "DecodingError"]);
  }
  expect(evidence.node.output[3]).toBe("TypeError");
  expect(evidence.phone.output[3]).toBe("DecodingError");
});
