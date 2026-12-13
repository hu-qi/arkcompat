import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packageNpm, verifySnapshots } from "./package-npm-candidate.mjs";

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
      const installed = join(prefix, "node_modules", manifest.name);
      const checks = verifySnapshots(installed);
      const readme = readFileSync(join(installed, "README.md"), "utf8");
      for (const { path } of checks) {
        if (!readme.includes(path))
          throw new Error("Update the npm snapshot instructions.");
      }
      const command = join(prefix, "node_modules", ".bin", "arkcompat");
      const profile = [
        "--runtime",
        "arkts",
        "--release",
        "6.0.0",
        "--api-level",
        "20",
      ];
      const args = [
        "scan",
        join(root, "fixtures/developer/yarn-berry-graph"),
        ...profile,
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
      const rules = checks.find((entry) => entry.kind === "rules");
      const knowledge = checks.find((entry) => entry.kind === "knowledge");
      const knowledgePath = join(installed, knowledge.path);
      const { generatedAt } = JSON.parse(readFileSync(knowledgePath, "utf8"));
      const report = JSON.parse(
        execFileSync(
          command,
          [
            "assess",
            join(root, "fixtures/developer/source-api"),
            ...profile,
            "--rules",
            join(installed, rules.path),
            "--knowledge",
            knowledgePath,
            "--as-of",
            generatedAt,
          ],
          { encoding: "utf8" },
        ),
      );
      if (
        report.snapshots.rules.sha256 !== rules.sha256 ||
        report.snapshots.knowledge.sha256 !== knowledge.canonicalSha256 ||
        report.snapshots.knowledge.asOf !== generatedAt ||
        !report.summary.apis.incompatible ||
        !report.summary.apis.unknown
      )
        throw new Error("Installed npm CLI assessment failed.");
    },
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
