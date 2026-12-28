import { execFileSync, spawnSync } from "node:child_process";
import {
  access,
  mkdtemp,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { buildScanSummary, scanProject } from "@arkcompat/core";
import type { KnowledgeSnapshot, TargetProfile } from "@arkcompat/contracts";
import { WorkspaceScanner } from "../apps/mcp/src/scanner.js";

const target: TargetProfile = {
  os: "HarmonyOS",
  release: "6.0.0",
  runtime: "arkts",
};
const roots: string[] = [];
const clients: Client[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-mcp-"));
  roots.push(root);
  await mkdir(join(root, "project"));
  await writeFile(
    join(root, "project/package.json"),
    JSON.stringify({ scripts: { postinstall: "touch SHOULD_NOT_EXIST" } }),
  );
  await writeFile(
    join(root, "project/main.ts"),
    'import * as fs from "node:fs"; fs.readFile("PRIVATE_PAYLOAD"); throw new Error("EXECUTED");',
  );
  return root;
}
async function connect(root: string, grant = true, options: string[] = []) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      resolve("apps/mcp/dist/index.js"),
      "--workspace",
      root,
      ...(grant ? ["--allow-report-access"] : []),
      ...options,
    ],
    stderr: "pipe",
  });
  let errors = "";
  transport.stderr?.on("data", (chunk) => {
    errors += String(chunk);
  });
  const client = new Client({ name: "arkcompat-test", version: "0.0.0" });
  clients.push(client);
  await client.connect(transport);
  return { client, errors: () => errors };
}

async function knowledgeSnapshot(reviewed: boolean) {
  const snapshot = JSON.parse(
    await readFile("fixtures/developer/knowledge/snapshot.json", "utf8"),
  ) as KnowledgeSnapshot;
  if (reviewed)
    snapshot.records[0]!.review = {
      state: "reviewed",
      reviewer: "developer-fixture-author",
      reviewedAt: snapshot.generatedAt,
    };
  const root = await fixture();
  const path = join(root, "knowledge.json");
  await writeFile(path, JSON.stringify(snapshot));
  return { root, path };
}

const knowledgeQuery = {
  package: "synthetic-source",
  version: "1.2.0",
  target: {
    os: "HarmonyOS",
    release: "6.0.0",
    runtime: "arkts",
    apiLevel: 20,
  } as const,
};
const knowledgeAsOf = "2026-11-07T00:00:00Z";
it("negotiates real stdio tools and preserves complete core/CLI report parity", async () => {
  const root = await fixture();
  const { client, errors } = await connect(root);
  const tools = await client.listTools();
  expect(tools.tools.map((tool) => tool.name).sort()).toEqual([
    "compat.assess",
    "compat.catalog",
    "compat.explain",
    "compat.plan",
    "compat.query_knowledge",
    "compat.scan",
    "compat.summarize",
    "compat.triage",
  ]);
  const preSummary = await client.callTool({
    name: "compat.summarize",
    arguments: {},
  });
  expect(preSummary.isError).toBe(true);
  const result = await client.callTool({
    name: "compat.scan",
    arguments: { project: "project", target },
  });
  const report = await scanProject(join(root, "project"), target);
  const cli = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "apps/cli/dist/index.js",
        "scan",
        join(root, "project"),
        "--runtime",
        target.runtime,
        "--release",
        target.release,
      ],
      { encoding: "utf8" },
    ),
  );
  expect({
    structured: result.structuredContent,
    cli,
    errors: errors(),
    private: JSON.stringify(result).includes("PRIVATE_PAYLOAD"),
  }).toEqual({ structured: report, cli: report, errors: "", private: false });
  const explained = await client.callTool({
    name: "compat.explain",
    arguments: { findingId: report.findings[0]!.id },
  });
  expect(explained.structuredContent).toEqual({
    finding: report.findings[0],
    snapshots: report.snapshots,
    coverage: report.coverage,
  });
  const summarized = await client.callTool({
    name: "compat.summarize",
    arguments: {},
  });
  expect(summarized.structuredContent).toEqual(buildScanSummary(report));
  await expect(
    access(join(root, "project/SHOULD_NOT_EXIST")),
  ).rejects.toThrow();
}, 15000);

it("allows the configured root itself and reports source symlinks as skipped", async () => {
  const root = await fixture();
  await symlink("main.ts", join(root, "project/link.ts"));
  const scanner = await WorkspaceScanner.create(join(root, "project"), true);
  const report = await scanner.scan(".", target);
  expect(report.coverage.limitations).toContainEqual({
    code: "symlink-skipped",
    path: "link.ts",
  });
});
it("does not permit a tool call to grant report access", async () => {
  const { client } = await connect(await fixture(), false);
  const result = await client.callTool({
    name: "compat.scan",
    arguments: { project: "project", target },
  });
  expect({ error: result.isError, text: result.content }).toEqual({
    error: true,
    text: [
      {
        type: "text",
        text: "Report access is disabled; the operator must enable --allow-report-access.",
      },
    ],
  });
});
it("returns unavailable knowledge rather than invented mappings", async () => {
  const { client } = await connect(await fixture());
  const result = await client.callTool({
    name: "compat.query_knowledge",
    arguments: knowledgeQuery,
  });
  expect(result.structuredContent).toEqual({
    status: "unknown",
    snapshot: "none",
    replacements: [],
    explanation:
      "No knowledge snapshot loaded; no verified substitute is available.",
  });
});

it("queries an explicitly loaded reviewed snapshot without promotion", async () => {
  const knowledge = await knowledgeSnapshot(true);
  const snapshot = JSON.parse(
    await readFile(knowledge.path, "utf8"),
  ) as KnowledgeSnapshot;
  const { client, errors } = await connect(knowledge.root, true, [
    "--knowledge-snapshot",
    knowledge.path,
    "--knowledge-as-of",
    knowledgeAsOf,
  ]);
  const result = await client.callTool({
    name: "compat.query_knowledge",
    arguments: knowledgeQuery,
  });

  expect(result.structuredContent).toMatchObject({
    status: "unknown",
    snapshotId: snapshot.snapshotId,
    totalRecords: 1,
    consideredRecords: 1,
    matches: snapshot.records,
    excluded: [],
    limitation:
      "Metadata matches only; provenance, review identity and compatibility are not verified. No recommendation is made.",
  });
  expect(JSON.stringify(result)).not.toContain("verified-compatible");
  expect(errors()).toBe("");
});

it("withholds unreviewed candidate records and preserves exclusion reasons", async () => {
  const knowledge = await knowledgeSnapshot(false);
  const { client } = await connect(knowledge.root, true, [
    "--knowledge-snapshot",
    knowledge.path,
    "--knowledge-as-of",
    knowledgeAsOf,
  ]);
  const result = await client.callTool({
    name: "compat.query_knowledge",
    arguments: knowledgeQuery,
  });

  expect(result.structuredContent).toMatchObject({
    status: "unknown",
    matches: [],
    excluded: [{ id: "synthetic.mapping", reasons: ["not-reviewed"] }],
  });
});

it("requires an explicit exact query when knowledge is enabled", async () => {
  const knowledge = await knowledgeSnapshot(true);
  const { client } = await connect(knowledge.root, true, [
    "--knowledge-snapshot",
    knowledge.path,
    "--knowledge-as-of",
    knowledgeAsOf,
  ]);
  for (const args of [
    { package: "synthetic-source" },
    { ...knowledgeQuery, version: "^1.0.0" },
    {
      ...knowledgeQuery,
      target: { ...knowledgeQuery.target, apiLevel: undefined },
    },
  ]) {
    const result = await client.callTool({
      name: "compat.query_knowledge",
      arguments: args,
    });
    expect(result.isError).toBe(true);
  }
});

it.each([
  ["snapshot-only", ["--knowledge-snapshot"]],
  ["as-of-only", ["--knowledge-as-of", knowledgeAsOf]],
  [
    "invalid-as-of",
    [
      "--knowledge-snapshot",
      "/private/tmp/PRIVATE_KNOWLEDGE.json",
      "--knowledge-as-of",
      "yesterday",
    ],
  ],
])(
  "rejects incomplete knowledge startup configuration: %s",
  (_label, options) => {
    const result = spawnSync(
      process.execPath,
      ["apps/mcp/dist/index.js", "--workspace", "/tmp", ...options],
      { encoding: "utf8" },
    );
    expect({ status: result.status, stdout: result.stdout }).toEqual({
      status: 1,
      stdout: "",
    });
    expect(result.stderr).not.toContain("PRIVATE_KNOWLEDGE");
  },
);

it("rejects a symlinked or invalid knowledge snapshot without leaking its path", async () => {
  const root = await fixture();
  const source = join(root, "knowledge.json");
  const linked = join(root, "linked-knowledge.json");
  const malformed = join(root, "malformed-knowledge.json");
  await writeFile(source, "{");
  await writeFile(malformed, "{");
  await symlink(source, linked);
  for (const path of [
    linked,
    malformed,
    join(root, "PRIVATE_MISSING_KNOWLEDGE.json"),
  ]) {
    const result = spawnSync(
      process.execPath,
      [
        "apps/mcp/dist/index.js",
        "--workspace",
        root,
        "--knowledge-snapshot",
        path,
        "--knowledge-as-of",
        knowledgeAsOf,
      ],
      { encoding: "utf8" },
    );
    expect({ status: result.status, stdout: result.stdout }).toEqual({
      status: 1,
      stdout: "",
    });
    expect(result.stderr).not.toContain(path);
    expect(result.stderr).not.toContain("PRIVATE_MISSING_KNOWLEDGE");
  }
});
it.each([
  "../outside",
  "/tmp",
  "C:\\private",
  "\\\\server\\share",
  "project/../project",
  "project\\file",
  "project\u0000bad",
  "https://example.invalid",
])(
  "rejects unsafe project path %s without returning local paths",
  async (project) => {
    const scanner = await WorkspaceScanner.create(await fixture(), true);
    await expect(scanner.scan(project, target)).rejects.toThrow(
      "Project must be a relative directory within the configured workspace.",
    );
  },
);
it("rejects symlink escape and missing/non-directory project paths", async () => {
  const root = await fixture();
  const outside = await fixture();
  await symlink(join(outside, "project"), join(root, "escape"), "dir");
  const scanner = await WorkspaceScanner.create(root, true);
  for (const project of ["escape", "missing", "project/package.json"])
    await expect(scanner.scan(project, target)).rejects.toThrow(
      "Project must be a relative directory within the configured workspace.",
    );
});
it("validates target and strict argument schemas over the protocol", async () => {
  const { client } = await connect(await fixture());
  for (const args of [
    { project: "project", target: { ...target, release: "latest" } },
    { project: "project", target: { ...target, apiLevel: 0 } },
    { project: "project", target, allowReportAccess: true },
  ]) {
    const result = await client.callTool({
      name: "compat.scan",
      arguments: args,
    });
    expect(result.isError).toBe(true);
  }
});
it("clears previous findings on failed scans and never explains unknown IDs", async () => {
  const scanner = await WorkspaceScanner.create(await fixture(), true);
  const report = await scanner.scan("project", target);
  await expect(scanner.scan("../denied", target)).rejects.toThrow();
  expect(() => scanner.explain(report.findings[0]!.id)).toThrow(
    "Finding is unavailable; scan this workspace first.",
  );
});
it("terminates a scan on the deadline and rejects oversized reports", async () => {
  const root = await fixture();
  const timed = await WorkspaceScanner.create(root, true, { timeoutMs: 1 });
  await expect(timed.scan("project", target)).rejects.toThrow(
    "Scan time limit exceeded.",
  );
  const bounded = await WorkspaceScanner.create(root, true, {
    maxReportBytes: 1,
  });
  await expect(bounded.scan("project", target)).rejects.toThrow(
    "Report size limit exceeded.",
  );
});
it("rejects concurrent scans and supports cancellation", async () => {
  const scanner = await WorkspaceScanner.create(await fixture(), true);
  const controller = new AbortController();
  const first = scanner.scan("project", target, controller.signal);
  await expect(scanner.scan("project", target)).rejects.toThrow(
    "A scan is already running.",
  );
  controller.abort();
  await expect(first).rejects.toThrow("Scan cancelled.");
});
it("keeps startup errors off stdout and does not leak invalid workspace paths", () => {
  const result = spawnSync(
    process.execPath,
    ["apps/mcp/dist/index.js", "--workspace", "/PRIVATE_NOT_FOUND"],
    { encoding: "utf8" },
  );
  expect({
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr.includes("PRIVATE_NOT_FOUND"),
  }).toEqual({ status: 1, stdout: "", stderr: false });
});

it("exits cleanly at stdin EOF and closes an oversized protocol message", async () => {
  const root = await fixture();
  const args = ["apps/mcp/dist/index.js", "--workspace", root];
  const eof = spawnSync(process.execPath, args, {
    input: "",
    encoding: "utf8",
    timeout: 3000,
  });
  const oversized = spawnSync(process.execPath, args, {
    input: "x".repeat(65537),
    encoding: "utf8",
    timeout: 3000,
  });
  expect({
    eof: eof.status,
    eofOutput: eof.stdout,
    oversized: oversized.status,
    oversizedOutput: oversized.stdout,
    diagnostic: oversized.stderr,
  }).toEqual({
    eof: 0,
    eofOutput: "",
    oversized: 0,
    oversizedOutput: "",
    diagnostic: "MCP transport error.\n",
  });
});

it("preserves Berry schema0.6 findings and graph across MCP/core and Web projection", async () => {
  const { client } = await connect(
    resolve("fixtures/developer/yarn-berry-graph"),
  );
  const result = await client.callTool({
    name: "compat.scan",
    arguments: { project: ".", target },
  });
  const report = await scanProject(
    "fixtures/developer/yarn-berry-graph",
    target,
  );
  const { parseReport } = await import("../apps/web/src/model.js");
  expect({
    mcp: result.structuredContent,
    web: parseReport(JSON.stringify(report)),
    coverage: report.coverage.dependencyGraph,
  }).toEqual({
    mcp: report,
    web: report,
    coverage: "yarn-berry-lockfile-partial",
  });
});

it("supports exclude filtering on compat.scan and rejects invalid exclude patterns", async () => {
  const root = await fixture();
  await mkdir(join(root, "project/test"));
  await writeFile(
    join(root, "project/test/mock.ts"),
    'import * as http from "node:http"; export { http };',
  );
  const { client } = await connect(root);
  const filtered = await client.callTool({
    name: "compat.scan",
    arguments: { project: "project", target, exclude: ["test"] },
  });
  const expected = await scanProject(join(root, "project"), target, {
    exclude: ["test"],
  });
  expect(filtered.structuredContent).toEqual(expected);
  expect(
    (
      filtered.structuredContent as {
        findings: { location?: { file?: string } }[];
      }
    ).findings.some((f) => f.location?.file?.startsWith("test/")),
  ).toBe(false);

  const invalid = await client.callTool({
    name: "compat.scan",
    arguments: { project: "project", target, exclude: ["../escape"] },
  });
  expect(invalid.isError).toBe(true);
});

it("runs compat.assess and compat.catalog with bundled snapshots over stdio", async () => {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-mcp-assess-"));
  roots.push(root);
  await mkdir(join(root, "app"), { recursive: true });
  await writeFile(
    join(root, "app", "package.json"),
    JSON.stringify({ name: "mcp-app", dependencies: { axios: "1.21.1" } }),
  );
  await writeFile(
    join(root, "app", "package-lock.json"),
    JSON.stringify({
      name: "mcp-app",
      lockfileVersion: 3,
      packages: {
        "": { name: "mcp-app", dependencies: { axios: "1.21.1" } },
        "node_modules/axios": { version: "1.21.1" },
      },
    }),
  );
  await writeFile(
    join(root, "app", "index.ts"),
    "import fs from 'node:fs';\nfs.readFileSync('a.txt');\n",
  );
  const { client } = await connect(root);
  const planBefore = await client.callTool({
    name: "compat.plan",
    arguments: {},
  });
  expect(planBefore.isError).toBe(true);

  const triageBefore = await client.callTool({
    name: "compat.triage",
    arguments: {},
  });
  expect(triageBefore.isError).toBe(true);

  const assessed = await client.callTool({
    name: "compat.assess",
    arguments: { project: "app", target: { ...target, apiLevel: 20 } },
  });
  expect(assessed.isError).not.toBe(true);
  const assessBody = assessed.structuredContent as {
    summary: {
      apis: { incompatible: number };
      dependencies: { recommendedSubstitutes: number };
    };
  };
  expect(assessBody.summary.apis.incompatible).toBeGreaterThanOrEqual(1);
  expect(assessBody.summary.dependencies.recommendedSubstitutes).toBe(1);

  const planEn = await client.callTool({
    name: "compat.plan",
    arguments: { lang: "en" },
  });
  expect(planEn.isError).not.toBe(true);
  const planEnBody = planEn.structuredContent as {
    markdown: string;
    localInternalModuleCalls: number;
    externalUnknownApiCalls: number;
  };
  expect(planEnBody.markdown).toContain("## Prioritized migration plan");
  expect(planEnBody.markdown).toContain("axios → @ohos/axios");
  expect(planEnBody.markdown).not.toContain("## Dependency assessments");
  expect(planEnBody.localInternalModuleCalls).toBe(0);

  const planZh = await client.callTool({
    name: "compat.plan",
    arguments: { lang: "zh-CN" },
  });
  expect(planZh.isError).not.toBe(true);
  expect((planZh.structuredContent as { markdown: string }).markdown).toContain(
    "## 迁移行动清单（按优先级排序）",
  );
  expect(
    (planZh.structuredContent as { advisoryTriageSummary?: unknown })
      .advisoryTriageSummary,
  ).toBeTruthy();

  const triaged = await client.callTool({
    name: "compat.triage",
    arguments: { tier: "graph-taint", limit: 10 },
  });
  expect(triaged.isError).not.toBe(true);
  expect(
    (
      triaged.structuredContent as {
        disclaimer: string;
        dependencies: unknown[];
        dependenciesTotalMatched: number;
      }
    ).disclaimer,
  ).toContain("Unreviewed structural advisory triage");

  const cataloged = await client.callTool({
    name: "compat.catalog",
    arguments: { package: "axios" },
  });
  expect(cataloged.isError).not.toBe(true);
  expect(
    (cataloged.structuredContent as { ohpmRegistryLookup: unknown })
      .ohpmRegistryLookup,
  ).toBeTruthy();

  const compactAssess = await client.callTool({
    name: "compat.assess",
    arguments: {
      project: "app",
      target: { ...target, apiLevel: 20 },
      compact: true,
    },
  });
  expect(compactAssess.isError).not.toBe(true);
  expect(compactAssess.structuredContent).toMatchObject({
    compact: true,
    reason: "requested",
  });
});

it("auto-compacts compat.scan wire output above 3 MiB while keeping full report cached", async () => {
  const root = await fixture();
  const scanner = await WorkspaceScanner.create(root, true);
  const baseReport = await scanProject(join(root, "project"), target);
  const oversized = {
    ...baseReport,
    findings: Array.from({ length: 12000 }, (_, i) => ({
      ...baseReport.findings[0]!,
      id: i.toString(16).padStart(64, "0"),
    })),
  };
  scanner.scan = async () => oversized;
  const wire = (await scanner.scanWire("project", target)) as {
    compact: boolean;
    reason: string;
    sampleFindings: unknown[];
  };
  expect(wire.compact).toBe(true);
  expect(wire.reason).toBe("wire-budget-auto-compacted");
  expect(wire.sampleFindings).toHaveLength(50);
});
