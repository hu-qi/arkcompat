import { spawnSync, execFileSync } from "node:child_process";
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-action-"));
  roots.push(root);
  const workspace = join(root, "workspace");
  const runnerTemp = join(root, "runner");
  const output = join(root, "github-output");
  await mkdir(workspace);
  await mkdir(runnerTemp);
  await writeFile(
    join(workspace, "package.json"),
    JSON.stringify({
      private: true,
      scripts: { postinstall: "touch SHOULD_NOT_EXECUTE" },
    }),
  );
  await writeFile(
    join(workspace, "main.ts"),
    'import * as fs from "node:fs"; fs.readFile("PRIVATE_ARGUMENT"); throw new Error("MUST_NOT_RUN");',
  );
  await writeFile(output, "");
  return { root, workspace, runnerTemp, output };
}
function run(
  f: Awaited<ReturnType<typeof fixture>>,
  overrides: NodeJS.ProcessEnv = {},
) {
  return spawnSync(
    process.execPath,
    [resolve(".github/actions/arkcompat-scan/run.mjs")],
    {
      cwd: f.workspace,
      encoding: "utf8",
      timeout: 5000,
      env: {
        ...process.env,
        GITHUB_WORKSPACE: f.workspace,
        RUNNER_TEMP: f.runnerTemp,
        GITHUB_OUTPUT: f.output,
        ARKCOMPAT_SCAN_PROJECT: ".",
        ARKCOMPAT_SCAN_RUNTIME: "arkts",
        ARKCOMPAT_SCAN_RELEASE: "6.0.0",
        ARKCOMPAT_SCAN_API_LEVEL: "20",
        ...overrides,
      },
    },
  );
}
it("writes byte-identical canonical CLI output to a runner file without logging or executing input", async () => {
  const f = await fixture();
  const action = run(f);
  expect({
    status: action.status,
    stdout: action.stdout,
    stderr: action.stderr,
  }).toEqual({ status: 0, stdout: "", stderr: "" });
  const output = await readFile(f.output, "utf8");
  expect(output).toMatch(/^report-path=.*[\\/]report\.json\n$/);
  const report = await readFile(
    output.trim().slice("report-path=".length),
    "utf8",
  );
  const cli = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      f.workspace,
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
      "--api-level",
      "20",
    ],
    { encoding: "utf8" },
  );
  expect({
    bytes: report,
    privateArgument: report.includes("PRIVATE_ARGUMENT"),
    snapshots: JSON.parse(report).snapshots,
  }).toEqual({
    bytes: cli,
    privateArgument: false,
    snapshots: { rules: "none", knowledge: "none" },
  });
  await expect(
    access(join(f.workspace, "SHOULD_NOT_EXECUTE")),
  ).rejects.toThrow();
});
it.each([
  "../outside",
  "/tmp",
  "C:\\private",
  "\\\\host\\share",
  "sub/../other",
  "sub\\child",
  "sub\nchild",
])(
  "rejects unsafe project paths without declaring an output",
  async (project) => {
    const f = await fixture();
    const r = run(f, { ARKCOMPAT_SCAN_PROJECT: project });
    expect({
      status: r.status,
      stdout: r.stdout,
      output: await readFile(f.output, "utf8"),
      diagnostic: r.stderr.trim(),
    }).toEqual({
      status: 1,
      stdout: "",
      output: "",
      diagnostic:
        "ArkCompat: project must be a relative directory inside the workspace.",
    });
  },
);
it("rejects symlink escape and permits an ordinary nested project", async () => {
  const f = await fixture();
  const outside = await fixture();
  await symlink(outside.workspace, join(f.workspace, "escape"), "dir");
  expect(run(f, { ARKCOMPAT_SCAN_PROJECT: "escape" }).status).toBe(1);
  const nested = join(f.workspace, "nested");
  await mkdir(nested);
  await writeFile(join(nested, "package.json"), "{}");
  expect(run(f, { ARKCOMPAT_SCAN_PROJECT: "nested" }).status).toBe(0);
});
it("does not log raw parser data or publish output for invalid scan/profile input", async () => {
  const f = await fixture();
  const profile = run(f, {
    ARKCOMPAT_SCAN_RELEASE: "6.0.0; touch PRIVATE_PAYLOAD",
  });
  await writeFile(join(f.workspace, "package.json"), "{PRIVATE_PAYLOAD");
  const malformed = run(f);
  for (const r of [profile, malformed])
    expect({
      status: r.status,
      stdout: r.stdout,
      leak: r.stderr.includes("PRIVATE_PAYLOAD"),
    }).toEqual({ status: 1, stdout: "", leak: false });
  expect(await readFile(f.output, "utf8")).toBe("");
});
it("requires runner context rather than writing to an implicit working directory", async () => {
  const f = await fixture();
  const r = run(f, { GITHUB_OUTPUT: "" });
  expect({
    status: r.status,
    output: await readFile(f.output, "utf8"),
  }).toEqual({ status: 1, output: "" });
});
it("supports assess mode with incompatible-count output, markdown summary, and fail-on-incompatible gate", async () => {
  const f = await fixture();
  const assess = run(f, {
    ARKCOMPAT_SCAN_MODE: "assess",
    ARKCOMPAT_SCAN_EXCLUDE: "dist,coverage",
  });
  expect(assess.status, assess.stderr).toBe(0);
  const out = await readFile(f.output, "utf8");
  expect(out).toMatch(
    /^report-path=.*report\.json\nincompatible-count=[1-9]\d*\n$/,
  );
  const jsonPath = out.split("\n")[0]!.slice("report-path=".length);
  const report = JSON.parse(await readFile(jsonPath, "utf8"));
  expect(report.schemaVersion).toBe("0.1.0");
  expect(report.advisoryTriage).toBeDefined();

  await writeFile(f.output, "");
  const gated = run(f, {
    ARKCOMPAT_SCAN_MODE: "assess",
    ARKCOMPAT_FAIL_ON_INCOMPATIBLE: "true",
  });
  expect(gated.status).toBe(1);
  expect(gated.stderr).toContain("incompatible API usage(s)");

  await writeFile(f.output, "");
  const md = run(f, {
    ARKCOMPAT_SCAN_MODE: "assess",
    ARKCOMPAT_SCAN_FORMAT: "summary",
    ARKCOMPAT_SCAN_LANG: "zh-CN",
  });
  expect(md.status, md.stderr).toBe(0);
  const mdOut = await readFile(f.output, "utf8");
  const mdPath = mdOut.trim().slice("report-path=".length);
  expect(mdPath).toMatch(/report\.md$/);
  expect(await readFile(mdPath, "utf8")).toContain("ArkCompat 评估摘要");

  await writeFile(f.output, "");
  const sarif = run(f, {
    ARKCOMPAT_SCAN_MODE: "assess",
    ARKCOMPAT_SCAN_FORMAT: "sarif",
  });
  expect(sarif.status, sarif.stderr).toBe(0);
  const sarifPath = (await readFile(f.output, "utf8"))
    .trim()
    .slice("report-path=".length);
  expect(sarifPath).toMatch(/report\.sarif$/);
  expect(JSON.parse(await readFile(sarifPath, "utf8")).version).toBe("2.1.0");

  await writeFile(f.output, "");
  expect(run(f, { ARKCOMPAT_SCAN_MODE: "invalid" }).status).toBe(1);
  expect(run(f, { ARKCOMPAT_SCAN_EXCLUDE: "../escape" }).status).toBe(1);
  expect(run(f, { ARKCOMPAT_SCAN_FORMAT: "summary" }).status).toBe(1);
});
