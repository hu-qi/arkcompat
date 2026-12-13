import { execFileSync } from "node:child_process";
import {
  copyFileSync,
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

export function verifySnapshots(directory) {
  const result = execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL("./verify-data-snapshots.mjs", import.meta.url)),
      directory,
    ],
    { encoding: "utf8" },
  );
  return JSON.parse(result).checks;
}

export async function packageNpm({
  target,
  extra,
  root,
  usage,
  app,
  description,
  stageRuntime,
  verify,
}) {
  if (!target || extra.length || !target.endsWith(".tgz"))
    throw new Error(usage);
  const requested = resolve(target);
  const output = join(realpathSync(dirname(requested)), basename(requested));
  const inside = relative(root, output);
  if (!isAbsolute(inside) && inside !== ".." && !inside.startsWith(`..${sep}`))
    throw new Error("Output file must be outside the workspace.");

  if (lstatSync(output, { throwIfNoEntry: false }))
    throw new Error("Output file already exists.");

  const temporary = mkdtempSync(join(tmpdir(), "arkcompat-npm-"));
  try {
    const stage = join(temporary, "package");
    await stageRuntime(stage);
    const checks = verifySnapshots(root);
    const files = checks
      .filter((entry) => app === "cli" || entry.kind === "knowledge")
      .map((entry) => entry.path);
    if (app === "cli") files.push("data/snapshot-integrity.json");
    for (const path of files) {
      const destination = join(stage, path);
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(join(root, path), destination);
    }
    copyFileSync(
      join(root, "docs", app.toUpperCase() + "-NPM.md"),
      join(stage, "README.md"),
    );
    const manifestPath = join(stage, "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    delete manifest.private;
    manifest.description = description;
    manifest.repository = {
      type: "git",
      url: "git+https://github.com/hu-qi/arkcompat.git",
      directory: `apps/${app}`,
    };
    manifest.publishConfig = { access: "public" };
    manifest.bundleDependencies = Object.keys(manifest.dependencies);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(join(stage, "SHA256SUMS"), runtimeChecksums(stage));

    const archive = buildDeterministicTar(temporary);
    const tarball = join(temporary, "candidate.tgz");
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
    await verify({ prefix, stage, manifest, checks });

    writeFileSync(output, archive, { flag: "wx" });
    console.log(`Verified and wrote ${basename(output)}.`);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
