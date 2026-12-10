import { execFileSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";
import { buildDeterministicTar } from "./deterministic-tar.mjs";
import { runtimeChecksums } from "./runtime-sbom.mjs";
import { validateRuntimeProvenance } from "./validate-runtime-provenance.mjs";

const root = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const [target, ...extra] = process.argv.slice(2);

function packageNpmCli() {
  if (!target || extra.length || !target.endsWith(".tgz"))
    throw new Error("Usage: node scripts/package-cli-npm.mjs <new-file.tgz>");
  const requested = resolve(target);
  const output = join(realpathSync(dirname(requested)), basename(requested));
  const inside = relative(root, output);
  if (!isAbsolute(inside) && inside !== ".." && !inside.startsWith(`..${sep}`))
    throw new Error("Output file must be outside the workspace.");

  if (lstatSync(output, { throwIfNoEntry: false }))
    throw new Error("Output file already exists.");

  const temporary = mkdtempSync(join(tmpdir(), "arkcompat-cli-npm-"));
  try {
    const stage = join(temporary, "package");
    execFileSync(
      process.execPath,
      [join(root, "scripts/package-cli.mjs"), stage],
      {
        stdio: "inherit",
      },
    );
    const manifestPath = join(stage, "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    delete manifest.private;
    manifest.description =
      "Local HarmonyOS dependency and API compatibility scanner";
    manifest.repository = {
      type: "git",
      url: "git+https://github.com/hu-qi/arkcompat.git",
      directory: "apps/cli",
    };
    manifest.publishConfig = { access: "public" };
    manifest.bundleDependencies = Object.keys(manifest.dependencies);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(join(stage, "SHA256SUMS"), runtimeChecksums(stage));

    const archive = buildDeterministicTar(temporary);
    const tarball = join(temporary, "arkcompat-cli.tgz");
    writeFileSync(tarball, archive, { flag: "wx" });
    const extracted = join(temporary, "extracted");
    mkdirSync(extracted);
    execFileSync("tar", ["-xzf", tarball, "-C", extracted]);
    validateRuntimeProvenance(join(extracted, "package"));

    const prefix = join(temporary, "install");
    execFileSync(
      "npm",
      [
        "install",
        "--prefix",
        prefix,
        "--cache",
        join(temporary, "cache"),
        "--offline",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        tarball,
      ],
      { stdio: "inherit" },
    );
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

    writeFileSync(output, archive, { flag: "wx" });
    console.log(`Verified and wrote ${basename(output)}.`);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

try {
  packageNpmCli();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
