import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ajv } from "ajv";
import { afterEach, expect, it } from "vitest";
import { scanProject } from "@arkcompat/core";
import type { TargetProfile } from "@arkcompat/contracts";

const target: TargetProfile = {
  os: "HarmonyOS",
  release: "6.0.0",
  runtime: "arkts",
};
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((r) => rm(r, { recursive: true, force: true })),
  );
});

async function fixture(
  bunLock: string,
  manifest: unknown = {},
  extraFiles: Record<string, unknown> = {},
) {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-bun-"));
  roots.push(root);
  await writeFile(join(root, "package.json"), JSON.stringify(manifest));
  await writeFile(join(root, "bun.lock"), bunLock);
  for (const [rel, content] of Object.entries(extraFiles)) {
    const full = join(root, rel);
    await mkdir(join(full, ".."), { recursive: true });
    await writeFile(
      full,
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  return root;
}

it("parses Bun JSONC lockfile v1 with trailing commas, comments, nested hoisting, and workspaces", async () => {
  const lock = `{
    // Bun text lockfile comment
    "lockfileVersion": 1,
    "workspaces": {
      "": {
        "name": "root",
        "dependencies": {
          "a": "^1.0.0",
          "bad": "^2.0.0",
        },
      },
      "packages/app": {
        "name": "@repo/app",
        "version": "0.1.0",
        "dependencies": {
          "@repo/core": "workspace:*",
          "clsx": "^2.1.0",
        },
      },
    },
    "packages": {
      "@repo/core": ["@repo/core@workspace:packages/core"],
      "a": ["a@1.2.0", "", { "dependencies": { "shared": "^2.0.0" } }, "sha512-abc"],
      "a/shared": ["shared@2.3.0", "", {}, "sha512-def"],
      "bad": ["bad@1.0.0", "", {}, "sha512-ghi"],
      "clsx": ["clsx@2.1.1", "", {}, "sha512-jkl"],
      "shared": ["shared@1.0.0", "", {}, "sha512-mno"],
      "tarball-pkg": ["https://example.invalid/pkg.tgz?token=PRIVATE_TOKEN"],
    },
  }`;
  const root = await fixture(
    lock,
    {
      name: "root",
      private: true,
      workspaces: ["packages/*"],
      packageManager: "bun@1.5.0",
      dependencies: { a: "^1.0.0", bad: "^2.0.0" },
    },
    {
      "packages/app/package.json": {
        name: "@repo/app",
        version: "0.1.0",
        dependencies: { "@repo/core": "workspace:*", clsx: "^2.1.0" },
      },
      "packages/core/package.json": {
        name: "@repo/core",
        version: "0.1.0",
      },
    },
  );
  const report = await scanProject(root, target);
  const schema = JSON.parse(
    await readFile("packages/contracts/scan-report.schema.json", "utf8"),
  ) as object;
  expect(new Ajv({ allErrors: true }).compile(schema)(report)).toBe(true);
  expect(JSON.stringify(report)).not.toContain("PRIVATE_TOKEN");
  expect(report.coverage.dependencyGraph).toBe("bun-lockfile-partial");
  expect(report.dependencyGraph.source).toBe("bun.lock");
  expect(report.dependencyGraph.lockfileVersion).toBe(1);
  expect(
    report.dependencyGraph.edges.map((e) => [
      e.from,
      e.name,
      e.to,
      e.resolution,
    ]),
  ).toEqual([
    ["", "a", "bun:a", "locked"],
    ["", "bad", "bun:bad", "mismatch"],
    ["bun:a", "shared", "bun:a/shared", "locked"],
  ]);
  const appMod = report.modules?.find((m) => m.path === "packages/app");
  expect(appMod?.kind).toBe("bun");
  expect(appMod?.coverage).toBe("bun-lockfile-partial");
  expect(
    appMod?.dependencyGraph.edges.map((e) => [e.name, e.to, e.resolution]),
  ).toEqual([
    ["@repo/core", null, "unsupported"],
    ["clsx", "bun:clsx", "locked"],
  ]);
  expect(report.coverage.limitations).toEqual(
    expect.arrayContaining([
      { code: "bun-package-identity-unsupported", path: "bun.lock" },
      { code: "dependency-range-mismatch", path: "package.json" },
    ]),
  );
});

it("marks unsupported bun lockfileVersion as declarations-only and rejects malformed JSONC cleanly", async () => {
  const unsupported = await fixture(
    JSON.stringify({ lockfileVersion: 2, workspaces: {}, packages: {} }),
    { dependencies: { a: "^1.0.0" } },
  );
  const r = await scanProject(unsupported, target);
  expect(r.coverage.dependencyGraph).toBe("declarations-only");
  expect(r.coverage.limitations.map((l) => l.code)).toContain(
    "unsupported-bun-lockfile-version",
  );

  const malformed = await fixture("{ broken: true", {});
  await expect(scanProject(malformed, target)).rejects.toThrow(/bun\.lock/);

  const unsafeWs = await fixture(
    JSON.stringify({
      lockfileVersion: 1,
      workspaces: { "../escape": {} },
      packages: {},
    }),
    {},
  );
  await expect(scanProject(unsafeWs, target)).rejects.toThrow(
    /unsafe workspace/,
  );

  const cli = execFileSync(
    process.execPath,
    [
      "apps/cli/dist/index.js",
      "scan",
      await fixture(
        '{"lockfileVersion":1,"workspaces":{"":{}},"packages":{}}',
        {},
      ),
      "--runtime",
      "arkts",
      "--release",
      "6.0.0",
    ],
    { encoding: "utf8" },
  );
  expect(JSON.parse(cli).coverage.dependencyGraph).toBe("bun-lockfile-partial");
});

it("covers scoped hoisting, aliases, peer/missing/mismatch edges, workspace gaps, and validation bounds", async () => {
  const root = await fixture(
    JSON.stringify({
      lockfileVersion: 1,
      workspaces: {
        "": {
          dependencies: {
            aliased: "npm:real@^1.0.0",
            "bad-alias": "npm:other@^1.0.0",
            missing: "^1.0.0",
            drift: "^2.0.0",
            "bad-spec": "https://example.invalid/a.tgz",
          },
          peerDependencies: { host: "^1.0.0" },
        },
        "packages/alpha": {
          dependencies: {
            parent: "^1.0.0",
            missing: "^1.0.0",
            "bad-ws": "^1.0.0",
          },
          peerDependencies: { host: "^1.0.0" },
        },
      },
      packages: {
        "@scope/lib": ["@scope/lib@1.0.0", "", {}, "sha512-s"],
        aliased: ["real@1.0.0", "", {}, "sha512-a"],
        "bad-alias": ["real@1.0.0", "", {}, "sha512-b"],
        "bad-spec": ["https://example.invalid/a.tgz"],
        parent: [
          "parent@1.0.0",
          "",
          {
            dependencies: {
              "@scope/lib": "^1.0.0",
              child: "^2.0.0",
              "bad-spec": "1.0.0",
            },
            devDependencies: { "ignored-dev": "^1.0.0" },
          },
          "sha512-p",
        ],
        "parent/child": [
          "child@2.0.0",
          "",
          { dependencies: { "@scope/lib": "^1.0.0" } },
          "sha512-c",
        ],
        "parent/@scope/sub": [
          "@scope/sub@1.0.0",
          "",
          { dependencies: { "deep-dep": "^1.0.0" } },
          "sha512-d",
        ],
        "parent/@scope/sub/deep-dep": ["deep-dep@1.0.0", "", {}, "sha512-dd"],
        "ws-only": ["ws-only@workspace:packages/other"],
      },
    }),
    {
      name: "root",
      private: true,
      workspaces: ["packages/*"],
      dependencies: {
        aliased: "npm:real@^1.0.0",
        "bad-alias": "npm:other@^1.0.0",
        missing: "^1.0.0",
        "extra-in-manifest": "^1.0.0",
        "bad-spec": "https://example.invalid/a.tgz",
        "ws-only": "^1.0.0",
      },
      peerDependencies: { host: "^1.0.0" },
    },
    {
      "packages/alpha/package.json": {
        name: "@repo/alpha",
        version: "1.0.0",
        dependencies: {
          parent: "^1.0.0",
          aliased: "npm:real@^1.0.0",
          "bad-alias": "npm:other@^1.0.0",
          missing: "^1.0.0",
        },
        peerDependencies: { host: "^1.0.0" },
      },
      "packages/orphan/package.json": {
        name: "@repo/orphan",
        version: "1.0.0",
        dependencies: { parent: "^1.0.0" },
      },
    },
  );
  const report = await scanProject(root, target);
  expect(report.coverage.limitations.map((l) => l.code)).toEqual(
    expect.arrayContaining([
      "manifest-lockfile-mismatch",
      "dependency-edge-missing",
      "dependency-edge-unsupported",
      "dependency-range-mismatch",
      "bun-workspace-lock-entry-missing",
    ]),
  );
  const alpha = report.modules?.find((m) => m.path === "packages/alpha");
  expect(alpha?.coverage).toBe("bun-lockfile-partial");
  expect(alpha?.dependencyGraph.nodes.map((n) => n.id)).toEqual(
    expect.arrayContaining([
      "bun:parent",
      "bun:parent/child",
      "bun:@scope/lib",
    ]),
  );
  expect(
    alpha?.dependencyGraph.edges.find((e) => e.name === "bad-alias")
      ?.resolution,
  ).toBe("mismatch");
  expect(
    alpha?.dependencyGraph.edges.find((e) => e.name === "missing")?.resolution,
  ).toBe("missing");
  expect(
    alpha?.dependencyGraph.edges.find((e) => e.name === "host")?.resolution,
  ).toBe("unsupported");

  // Unparsed lockfile version still marks workspace as declarations-only
  const v2Ws = await fixture(
    JSON.stringify({ lockfileVersion: 2, workspaces: {}, packages: {} }),
    { workspaces: ["packages/*"] },
    { "packages/a/package.json": { name: "@repo/a", version: "1.0.0" } },
  );
  const r2 = await scanProject(v2Ws, target);
  expect(r2.coverage.limitations.map((l) => l.code)).toContain(
    "bun-workspace-lock-not-parsed",
  );

  // Structural validation errors
  for (const [label, content, re] of [
    ["array root", "[]", /JSONC object/],
    ["bad version", '{"lockfileVersion": 0}', /lockfileVersion/],
    [
      "bad workspaces",
      '{"lockfileVersion": 1, "workspaces": []}',
      /workspaces/,
    ],
    [
      "bad ws entry",
      '{"lockfileVersion": 1, "workspaces": {"": []}}',
      /workspace entry/,
    ],
    ["bad packages", '{"lockfileVersion": 1, "packages": []}', /packages/],
    ["bad tuple", '{"lockfileVersion": 1, "packages": {"a": []}}', /tuple/],
    [
      "long tuple",
      '{"lockfileVersion": 1, "packages": {"a": ["a@1.0.0", "", {}, "", "x"]}}',
      /tuple exceeds/,
    ],
    [
      "bad meta",
      '{"lockfileVersion": 1, "packages": {"a": ["a@1.0.0", "", []]}}',
      /metadata/,
    ],
    [
      "long line",
      `{"lockfileVersion":1,"pad":"${"x".repeat(17000)}"}`,
      /line length limit/,
    ],
  ] as const) {
    const dir = await fixture(content, {});
    await expect(scanProject(dir, target), label).rejects.toThrow(re);
  }
});
