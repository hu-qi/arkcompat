import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, parse } from "node:path";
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
    execFileSync(process.platform === "win32" ? "pnpm.cmd" : "pnpm", args, {
      cwd: root,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
  runPnpm(["exec", "tsc", "-b", "apps/mcp", "apps/cli"]);
  const tempBase =
    parse(tmpdir()).root.toLowerCase() === parse(root).root.toLowerCase()
      ? tmpdir()
      : dirname(root);
  const temporary = mkdtempSync(join(tempBase, "arkcompat-mcp-deploy-"));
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
    mkdirSync(stage);
    renameSync(join(runtime, "dist"), join(stage, "dist"));
    renameSync(dependencies, join(stage, "node_modules"));
    for (const relData of [
      "data/rules/harmonyos-api-rules.json",
      "data/knowledge/package-compatibility.json",
      "data/catalog/ohpm-registry-index.json",
    ]) {
      const dst = join(stage, relData);
      mkdirSync(dirname(dst), { recursive: true });
      copyFileSync(join(root, relData), dst);
    }
    writeFileSync(
      join(stage, "package.json"),
      JSON.stringify(manifest, null, 2) + "\n",
    );
    copyFileSync(join(root, "LICENSE"), join(stage, "LICENSE"));
    writeFileSync(
      join(stage, "THIRD-PARTY-NOTICES.json"),
      JSON.stringify(runtimeNotices(stage), null, 2) + "\n",
    );
    writeRuntimeProvenance(stage);
  } finally {
    rmSync(temporary, { force: true, recursive: true });
  }
}

async function verifyMcp({ prefix, manifest, checks }) {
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
      [
        "compat.assess",
        "compat.catalog",
        "compat.explain",
        "compat.plan",
        "compat.query_knowledge",
        "compat.scan",
        "compat.summarize",
        "compat.triage",
      ],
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
    const summarized = await call("compat.summarize", {});
    assert.equal(
      summarized.structuredContent?.kind,
      "scan",
      "Installed MCP summarize did not return a scan summary.",
    );
    assert.equal(
      summarized.structuredContent?.schemaVersion,
      expected.schemaVersion,
      "Installed MCP summarize schemaVersion differs from CLI report.",
    );
    assert.equal(
      summarized.structuredContent?.findings?.total,
      expected.findings.length,
      "Installed MCP summarize findings count differs from CLI report.",
    );
    const assessed = await call("compat.assess", {
      project: ".",
      target: expected.target,
    });
    assert.notEqual(
      assessed.isError,
      true,
      "Installed MCP compat.assess failed.",
    );
    assert.notEqual(
      assessed.structuredContent?.snapshots?.rules,
      "none",
      "Installed MCP compat.assess did not load bundled rules.",
    );
    assert.notEqual(
      assessed.structuredContent?.snapshots?.knowledge,
      "none",
      "Installed MCP compat.assess did not load bundled knowledge.",
    );
    assert.ok(
      assessed.structuredContent?.advisoryTriage,
      "Installed MCP compat.assess did not include advisoryTriage.",
    );
    assert.ok(
      assessed.structuredContent?.ohpmGapLookup,
      "Installed MCP compat.assess did not include ohpmGapLookup.",
    );
    const plan = await call("compat.plan", { lang: "zh-CN" });
    assert.notEqual(plan.isError, true, "Installed MCP compat.plan failed.");
    assert.match(
      plan.structuredContent?.markdown ?? "",
      /## 迁移行动清单/,
      "Installed MCP compat.plan did not emit prioritized plan.",
    );
    const triage = await call("compat.triage", { limit: 10 });
    assert.notEqual(
      triage.isError,
      true,
      "Installed MCP compat.triage failed.",
    );
    assert.ok(
      triage.structuredContent?.disclaimer,
      "Installed MCP compat.triage missing disclaimer.",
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

  const installed = join(prefix, "node_modules", manifest.name);
  const entry = checks.find((item) => item.kind === "knowledge");
  const snapshotPath = join(installed, entry.path);
  const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
  const readme = readFileSync(join(installed, "README.md"), "utf8");
  assert(readme.includes(entry.path));
  assert(readme.includes(snapshot.generatedAt));
  const limited = new Client({
    name: "arkcompat-knowledge-smoke",
    version: "0.1.0",
  });
  const limitedTransport = new StdioClientTransport({
    command: join(prefix, "node_modules", ".bin", "arkcompat-mcp"),
    args: [
      "--workspace",
      fixture,
      "--knowledge-snapshot",
      snapshotPath,
      "--knowledge-as-of",
      snapshot.generatedAt,
    ],
    cwd: prefix,
    stderr: "pipe",
  });
  try {
    await limited.connect(limitedTransport, { timeout: 10000 });
    const denied = await limited.callTool(
      {
        name: "compat.scan",
        arguments: { project: ".", target: expected.target },
      },
      undefined,
      { timeout: 10000 },
    );
    assert.equal(denied.isError, true);
    assert.match(denied.content[0].text, /Report access is disabled/);
    const result = await limited.callTool(
      {
        name: "compat.query_knowledge",
        arguments: {
          package: "axios",
          version: "1.21.1",
          target: expected.target,
        },
      },
      undefined,
      { timeout: 10000 },
    );
    const data = result.structuredContent;
    assert.equal(data?.status, "unknown");
    assert.equal(data.snapshotId, entry.snapshotId);
    assert.equal(data.contentHash, entry.canonicalSha256);
    assert.equal(data.matches?.length, 1);
    assert.equal(data.matches[0].id, "npm.axios.to.ohos-axios.api20");
    assert.deepEqual(data.excluded, [
      {
        id: "npm.axios.to.ohos-axios.api26",
        reasons: ["release-mismatch", "api-level-mismatch"],
      },
    ]);
  } finally {
    await limited.close();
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
