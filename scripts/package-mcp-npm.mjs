import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { packageNpm } from "./package-npm-candidate.mjs";
import { runtimeNotices } from "./runtime-notices.mjs";
import { writeRuntimeProvenance } from "./runtime-sbom.mjs";

const root = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const [targetFile, ...extra] = process.argv.slice(2);

function stageMcp(stage) {
  const runPnpm = (args) =>
    execFileSync("pnpm", args, { cwd: root, stdio: "inherit" });
  runPnpm(["exec", "tsc", "-b", "apps/mcp", "apps/cli"]);
  const temporary = mkdtempSync(join(tmpdir(), "arkcompat-mcp-deploy-"));
  const runtime = join(temporary, "runtime");
  try {
    runPnpm([
      "--filter",
      "@arkcompat/mcp",
      "--prod",
      "deploy",
      "--ignore-scripts",
      "--config.inject-workspace-packages=true",
      "--config.node-linker=hoisted",
      "--config.package-import-method=copy",
      runtime,
    ]);
    const dependencies = join(runtime, "node_modules");
    for (const metadata of [
      ".bin",
      ".modules.yaml",
      ".pnpm",
      ".pnpm-workspace-state-v1.json",
    ])
      rmSync(join(dependencies, metadata), { force: true, recursive: true });
    const readManifest = (path) => JSON.parse(readFileSync(path, "utf8"));
    const manifestPath = join(runtime, "package.json");
    const manifest = readManifest(join(root, "apps/mcp/package.json"));
    manifest.engines = readManifest(join(root, "package.json")).engines;
    manifest.mcpName = "io.github.hu-qi/arkcompat";
    for (const [name, version] of Object.entries(manifest.dependencies)) {
      if (version.startsWith("workspace:")) {
        manifest.dependencies[name] = readManifest(
          join(dependencies, name, "package.json"),
        ).version;
      }
    }
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    for (const source of ["src", "tsconfig.json", "pnpm-lock.yaml"])
      rmSync(join(runtime, source), { force: true, recursive: true });
    copyFileSync(join(root, "LICENSE"), join(runtime, "LICENSE"));
    writeFileSync(
      join(runtime, "THIRD-PARTY-NOTICES.json"),
      JSON.stringify(runtimeNotices(runtime), null, 2) + "\n",
    );
    writeRuntimeProvenance(runtime);
    renameSync(runtime, stage);
  } finally {
    rmSync(temporary, { force: true, recursive: true });
  }
}

async function verifyMcp({ prefix }) {
  const fixture = join(root, "fixtures/developer/yarn-berry-graph");
  const expected = JSON.parse(
    execFileSync(
      process.execPath,
      [
        join(root, "apps/cli/dist/index.js"),
        "scan",
        fixture,
        "--runtime",
        "arkts",
        "--release",
        "6.0.0",
        "--api-level",
        "20",
      ],
      { encoding: "utf8" },
    ),
  );
  const transport = new StdioClientTransport({
    command: join(prefix, "node_modules", ".bin", "arkcompat-mcp"),
    args: ["--workspace", fixture, "--allow-report-access"],
    cwd: prefix,
    stderr: "pipe",
  });
  const client = new Client({
    name: "arkcompat-mcp-package-smoke",
    version: "0.1.0",
  });
  try {
    await client.connect(transport, { timeout: 10000 });
    const call = (name, args) =>
      client.callTool({ name, arguments: args }, undefined, { timeout: 10000 });
    const tools = await client.listTools(undefined, { timeout: 10000 });
    assert.deepEqual(
      tools.tools.map(({ name }) => name).sort(),
      ["compat.explain", "compat.query_knowledge", "compat.scan"],
      "Installed MCP server did not register the expected tools.",
    );
    const scan = await call("compat.scan", {
      project: ".",
      target: expected.target,
    });
    assert.deepEqual(
      scan.structuredContent,
      expected,
      "Installed MCP report differs from CLI.",
    );
    const finding = expected.findings[0];
    const explained = await call("compat.explain", { findingId: finding.id });
    assert.deepEqual(
      explained.structuredContent,
      {
        finding,
        snapshots: expected.snapshots,
        coverage: expected.coverage,
      },
      "Installed MCP explanation differs from CLI.",
    );
    const knowledge = await call("compat.query_knowledge", {
      package: "undeclared-probe",
      version: "1.0.0",
      target: expected.target,
    });
    assert.equal(knowledge.structuredContent?.status, "unknown");
    assert.equal(knowledge.structuredContent?.snapshot, "none");
    assert.deepEqual(knowledge.structuredContent?.replacements, []);
  } finally {
    await client.close();
  }
}

try {
  await packageNpm({
    target: targetFile,
    extra,
    root,
    usage: "Usage: node scripts/package-mcp-npm.mjs <new-file.tgz>",
    app: "mcp",
    description: "Local HarmonyOS compatibility inventory via MCP stdio",
    stageRuntime: stageMcp,
    verify: verifyMcp,
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
