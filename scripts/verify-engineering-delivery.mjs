import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const runtimePaths = [
  "apps",
  "packages",
  ".github/actions",
  "pnpm-lock.yaml",
  "data/knowledge",
  "data/rules",
  "scripts/package-cli.mjs",
  "scripts/package-deveco.mjs",
  "scripts/package-release.mjs",
  "scripts/package-vscode.mjs",
  "scripts/verify-release.mjs",
  "scripts/deterministic-tar.mjs",
  "scripts/runtime-sbom.mjs",
  "scripts/runtime-notices.mjs",
  "scripts/validate-runtime-provenance.mjs",
];
const git = (args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 1024 * 1024,
    timeout: 10000,
  }).trim();

function evidenceBytes(path) {
  if (
    typeof path !== "string" ||
    !/^[A-Za-z0-9._/-]+$/.test(path) ||
    path.split("/").some((part) => !part || part === "." || part === "..") ||
    path.startsWith("/")
  )
    throw new Error("Unsafe evidence path.");
  const full = join(root, path);
  const stat = lstatSync(full);
  if (
    !stat.isFile() ||
    stat.size > 4 * 1024 * 1024 ||
    realpathSync(full) !== full
  )
    throw new Error("Evidence must be a bounded regular checkout file.");
  const bytes = readFileSync(full);
  if (bytes.length > 4 * 1024 * 1024)
    throw new Error("Evidence exceeds its size limit.");
  return bytes;
}

function verify(receipt) {
  if (
    receipt?.schemaVersion !== 1 ||
    receipt.scope !== "engineering-delivery" ||
    receipt.formalAcceptanceClaim !== false ||
    receipt.version !==
      JSON.parse(readFileSync(join(root, "package.json"))).version ||
    !/^[a-f0-9]{40}$/.test(receipt.releaseCommit)
  )
    throw new Error(
      "Engineering scope required; no formal acceptance claim is allowed.",
    );
  if (
    !Array.isArray(receipt.groups) ||
    receipt.groups.length !== 8 ||
    receipt.groups
      .map((g) => g?.id)
      .sort()
      .join(",") !== "E1,E2,E3,E4,E5,E6,E7,E8" ||
    receipt.groups.some(
      (g) =>
        g.complete !== true || !Array.isArray(g.evidence) || !g.evidence.length,
    )
  )
    throw new Error(
      "Incomplete engineering groups: require E1 through E8 exactly once.",
    );
  if (
    !Array.isArray(receipt.evidence) ||
    !receipt.evidence.length ||
    receipt.evidence.length > 128
  )
    throw new Error("Invalid evidence inventory.");
  const pinned = new Set();
  for (const entry of receipt.evidence) {
    const bytes = evidenceBytes(entry?.path);
    if (pinned.has(entry.path) || !/^[a-f0-9]{64}$/.test(entry.sha256))
      throw new Error("Invalid or duplicate evidence pin.");
    if (createHash("sha256").update(bytes).digest("hex") !== entry.sha256)
      throw new Error(`Evidence digest mismatch: ${entry.path}`);
    pinned.add(entry.path);
  }
  for (const group of receipt.groups)
    if (group.evidence.some((path) => !pinned.has(path)))
      throw new Error(`Unpinned group evidence: ${group.id}`);
  if (
    !Array.isArray(receipt.runtimeBindings) ||
    receipt.runtimeBindings.length !== runtimePaths.length ||
    receipt.runtimeBindings
      .map((b) => b?.path)
      .sort()
      .join(",") !== [...runtimePaths].sort().join(",")
  )
    throw new Error("Incomplete runtime source bindings.");
  for (const binding of receipt.runtimeBindings) {
    if (
      !/^[a-f0-9]{40}$/.test(binding.object) ||
      git(["rev-parse", `HEAD:${binding.path}`]) !== binding.object
    )
      throw new Error(
        `Runtime source differs from retained host evidence: ${binding.path}`,
      );
  }
  if (
    git([
      "status",
      "--porcelain",
      "--untracked-files=all",
      "--",
      ...runtimePaths,
    ])
  )
    throw new Error(
      "Runtime source differs: working tree or index has unverified changes.",
    );
  return {
    scope: "engineering-delivery",
    assessment: "pinned-evidence-and-source-identity-only",
    completed: 8,
    total: 8,
    percent: 100,
    formalAcceptanceClaim: false,
    evidenceFiles: pinned.size,
    runtimeBindings: runtimePaths.length,
    version: receipt.version,
  };
}

try {
  if (process.argv.length > 3)
    throw new Error(
      "Usage: node scripts/verify-engineering-delivery.mjs [receipt.json]",
    );
  const path = resolve(
    process.argv[2] ??
      join(root, "docs/evidence/engineering-delivery-2026-11-29/manifest.json"),
  );
  if (!lstatSync(path).isFile() || lstatSync(path).size > 256 * 1024)
    throw new Error("Receipt must be a bounded regular file.");
  const result = verify(JSON.parse(readFileSync(path, "utf8")));
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
} catch (error) {
  const message =
    error instanceof Error &&
    !(error instanceof SyntaxError) &&
    !Object.hasOwn(error, "code")
      ? error.message
      : "Unavailable or malformed engineering evidence.";
  process.stderr.write(`Engineering delivery check failed: ${message}\n`);
  process.exitCode = 1;
}
