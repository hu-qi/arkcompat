import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packageNpm } from "./package-npm-candidate.mjs";

const root = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const [target, ...extra] = process.argv.slice(2);

try {
  await packageNpm({
    target,
    extra,
    root,
    usage: "Usage: node scripts/package-cli-npm.mjs <new-file.tgz>",
    app: "cli",
    description: "Local HarmonyOS dependency and API compatibility scanner",
    stageRuntime(stage) {
      execFileSync(
        process.execPath,
        [join(root, "scripts/package-cli.mjs"), stage],
        { stdio: "inherit" },
      );
    },
    verify({ prefix, stage, manifest }) {
      const command = join(prefix, "node_modules", ".bin", "arkcompat");
      const args = [
        "scan",
        join(root, "fixtures/developer/yarn-berry-graph"),
        "--runtime",
        "arkts",
        "--release",
        "6.0.0",
        "--api-level",
        "20",
      ];
      const expected = execFileSync(process.execPath, [
        join(stage, manifest.bin.arkcompat),
        ...args,
      ]);
      const actual = execFileSync(command, args);
      if (!actual.equals(expected))
        throw new Error(
          "Installed npm CLI report differs from the portable CLI report.",
        );
    },
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
