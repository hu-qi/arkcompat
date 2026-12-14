import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

it("replays all five developer datasets and preserves the frozen evidence", async () => {
  const temp = await mkdtemp(join(tmpdir(), "arkcompat-baseline-"));
  const out = join(temp, "replay");
  try {
    execFileSync(process.execPath, ["scripts/benchmark-developer.mjs", out]);
    for (const file of [
      "summary.json",
      ...["npm", "yarn", "api", "mapping", "port"].map(
        (id) => id + ".predictions.json",
      ),
    ]) {
      expect(await readFile(join(out, file), "utf8")).toBe(
        await readFile(
          join("docs/evidence/benchmark-v1-2026-12-15", file),
          "utf8",
        ),
      );
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}, 60000);
