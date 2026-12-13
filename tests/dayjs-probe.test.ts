import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const dir = "spikes/harmony-runtime/dayjs";
it.each(["1.11.13", "1.11.23", "latest"])(
  "refuses unpinned Day.js input before evaluation (%s)",
  (version) => {
    const result = spawnSync(
      process.execPath,
      [dir + "/baseline.mjs", version],
      {
        input: 'throw new Error("unexpected-module-execution")',
        encoding: "utf8",
        timeout: 10000,
      },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "Unexpected Day.js version or module digest",
    );
    expect(result.stderr).not.toContain("unexpected-module-execution");
    expect(result.stdout).toBe("");
  },
);
it("rejects oversized library input", () => {
  const result = spawnSync(
    process.execPath,
    [dir + "/baseline.mjs", "1.11.13"],
    {
      input: Buffer.alloc(8193),
      encoding: "utf8",
      timeout: 10000,
    },
  );
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Day.js module exceeds size limit");
});

it("binds both recorded Node results to the exact case and page sources", () => {
  const evidence = JSON.parse(
    readFileSync("docs/evidence/dayjs-api20-build-2026-12-13.json", "utf8"),
  );
  for (const file of [
    "Index.ets",
    "Cases.ets",
    "baseline.mjs",
    "expected.json",
  ]) {
    expect(
      createHash("sha256")
        .update(readFileSync(dir + "/" + file))
        .digest("hex"),
    ).toBe(evidence.sources[file]);
  }
  const expected = JSON.parse(readFileSync(dir + "/expected.json", "utf8"));
  expect(expected).toHaveLength(9);
  expect(
    evidence.builds.map((item: { version: string }) => item.version),
  ).toEqual(["1.11.13", "1.11.23"]);
  for (const build of evidence.builds) {
    expect(build.nodeResults).toEqual(expected);
    expect(build.targetApi).toBe(20);
    expect(build.minApi).toBe(20);
  }
});
