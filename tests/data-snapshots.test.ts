import type { KnowledgeSnapshot } from "@arkcompat/contracts";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cp,
  mkdtemp,
  readFile,
  rm,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  exportKnowledge,
  importKnowledge,
} from "../packages/knowledge/src/index.js";

const script = resolve("scripts/verify-data-snapshots.mjs");
const roots: string[] = [];
const knowledge = "data/knowledge/curated-provenance-snapshot.json";
const rules = "data/rules/harmonyos-6.0-api20-rules.json";
const manifest = "data/snapshot-integrity.json";
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-data-gate-"));
  roots.push(root);
  await cp("data", join(root, "data"), { recursive: true });
  return root;
}
function run(root: string) {
  return spawnSync(process.execPath, [script, root], {
    encoding: "utf8",
    timeout: 10_000,
  });
}
type Pins = {
  entries: { path: string; sha256: string; canonicalSha256?: string }[];
};
type Rules = { generatedAt: string; rules: { id: string }[] };
async function mutate<T>(
  root: string,
  path: string,
  update: (data: T) => void,
  reseal = false,
) {
  const data = JSON.parse(await readFile(join(root, path), "utf8")) as T;
  update(data);
  const text = JSON.stringify(data, null, 2) + "\n";
  await writeFile(join(root, path), text);
  if (reseal) {
    const pins = JSON.parse(
      await readFile(join(root, manifest), "utf8"),
    ) as Pins;
    const entry = pins.entries.find(
      (item: { path: string }) => item.path === path,
    )!;
    entry.sha256 = digest(text);
    if (path === knowledge)
      entry.canonicalSha256 = digest(exportKnowledge(importKnowledge(text)));
    await writeFile(join(root, manifest), JSON.stringify(pins));
  }
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

it("checks both pinned snapshots and emits identical declared-metadata evidence", async () => {
  const root = await fixture();
  const first = run(root),
    second = run(root);
  expect({
    status: first.status,
    stable: first.stdout === second.stdout,
    summary: JSON.parse(first.stdout),
  }).toMatchObject({
    status: 0,
    stable: true,
    summary: {
      assessment: "declared-metadata-and-integrity-only",
      snapshots: 2,
      reviewedMappings: 0,
    },
  });
});
it("rejects changed snapshot bytes without a corresponding pin", async () => {
  const root = await fixture();
  await writeFile(
    join(root, knowledge),
    (await readFile(join(root, knowledge), "utf8")) + " ",
  );
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("digest mismatch"),
  });
});
it("rejects missing knowledge provenance even when its raw digest is resealed", async () => {
  const root = await fixture();
  await mutate<KnowledgeSnapshot>(root, knowledge, (d) => {
    d.records[0]!.provenance = [];
  });
  const pins = JSON.parse(await readFile(join(root, manifest), "utf8")) as Pins;
  pins.entries[0]!.sha256 = digest(
    await readFile(join(root, knowledge), "utf8"),
  );
  await writeFile(join(root, manifest), JSON.stringify(pins));
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Invalid knowledge metadata"),
  });
});
it("rejects candidate promotion even with valid review fields and updated digests", async () => {
  const root = await fixture();
  await mutate<KnowledgeSnapshot>(
    root,
    knowledge,
    (d) => {
      d.records[0]!.review = {
        state: "reviewed",
        reviewer: "developer-fixture",
        reviewedAt: d.generatedAt,
      };
    },
    true,
  );
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("candidate-only"),
  });
});
it("rejects an incorrect canonical export digest", async () => {
  const root = await fixture();
  await mutate<Pins>(root, manifest, (d) => {
    d.entries[0]!.canonicalSha256 = "0".repeat(64);
  });
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("canonical export digest mismatch"),
  });
});
it("rejects invalid rule dates after resealing their raw digest", async () => {
  const root = await fixture();
  await mutate<Rules>(
    root,
    rules,
    (d) => {
      d.generatedAt = "2026-02-30T00:00:00Z";
    },
    true,
  );
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("rule timestamp"),
  });
});
it("rejects duplicate rule identities after resealing their raw digest", async () => {
  const root = await fixture();
  await mutate<Rules>(
    root,
    rules,
    (d) => {
      d.rules[1]!.id = d.rules[0]!.id;
    },
    true,
  );
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("duplicate rule ID"),
  });
});
it("rejects an unlisted data snapshot", async () => {
  const root = await fixture();
  await cp(join(root, knowledge), join(root, "data/knowledge/unlisted.json"));
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("inventory mismatch"),
  });
});
it("rejects unsafe manifest paths before reading outside the data inventory", async () => {
  const root = await fixture();
  await mutate<Pins>(root, manifest, (d) => {
    d.entries[0]!.path = "../private.json";
  });
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Invalid snapshot inventory"),
  });
});
it("rejects a snapshot symlink", async () => {
  const root = await fixture();
  const copy = join(root, "outside.json");
  await cp(join(root, knowledge), copy);
  await unlink(join(root, knowledge));
  await symlink(copy, join(root, knowledge));
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("regular data file"),
  });
});

it("rejects a prepended BOM rather than silently normalizing pinned bytes", async () => {
  const root = await fixture();
  await writeFile(
    join(root, knowledge),
    "\ufeff" + (await readFile(join(root, knowledge), "utf8")),
  );
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("digest mismatch"),
  });
});
it("requires both rule and knowledge inventories even if files and pins are removed together", async () => {
  const root = await fixture();
  await unlink(join(root, rules));
  await mutate<Pins>(root, manifest, (d) => {
    d.entries.pop();
  });
  const result = run(root);
  expect({ status: result.status, error: result.stderr }).toMatchObject({
    status: 1,
    error: expect.stringContaining("Invalid snapshot inventory"),
  });
});

it.each(["%40iabtcf%2Fcore", "%40iabtechlabtcf%2Fcore-extra", "%ZZ", "core"])(
  "rejects resealed npm provenance for another identity (%s)",
  async (name) => {
    const root = await fixture();
    await mutate<KnowledgeSnapshot>(
      root,
      knowledge,
      (data) => {
        const entry = data.records.find(
          (r) => r.availability === "gitcode-port",
        )!;
        entry.provenance.find((p) =>
          p.url.startsWith("https://registry.npmjs.org/"),
        )!.url = `https://registry.npmjs.org/${name}/1.5.21`;
      },
      true,
    );
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("npm source identity mismatch");
  },
);

it.each([
  ["1.0.0", "1.21.1"],
  ["latest", "latest"],
  ["2.0.0", "2.0.0"],
])("rejects an invalid npm pin %s at %s", async (version, pathVersion) => {
  const root = await fixture();
  await mutate<KnowledgeSnapshot>(
    root,
    knowledge,
    (data) => {
      const source = data.records[0]!.provenance.find((p) =>
        p.url.startsWith("https://registry.npmjs.org/"),
      )!;
      source.sourceVersion = version;
      source.url = "https://registry.npmjs.org/axios/" + pathVersion;
    },
    true,
  );
  expect(run(root).stderr).toContain("npm source identity mismatch");
});

it("binds the GitCode IAB port to its declared upstream, not the older npm scope", async () => {
  const snapshot = importKnowledge(await readFile(knowledge, "utf8"));
  const ports = snapshot.records.filter(
    (r) => r.target?.name === "@ohos/ohos_iabtcf",
  );
  expect(ports).toHaveLength(1);
  const port = ports[0]!;
  expect(port.source).toEqual({
    name: "@iabtechlabtcf/core",
    versionRange: "1.5.21",
  });
  expect(port.target).toEqual({
    name: "@ohos/ohos_iabtcf",
    registry: "gitcode",
    versionRange: "1.0.0",
  });
  expect(port.review.state).toBe("candidate");
  expect(snapshot.records.some((r) => r.source.name === "@iabtcf/core")).toBe(
    false,
  );
  const evidence = JSON.parse(
    await readFile("docs/evidence/iab-upstream-2026-12-13.json", "utf8"),
  );
  expect(evidence.declaredUpstream).toBe(
    port.source.name + "@" + port.source.versionRange,
  );
  expect(evidence.build.probeSha256).toBe(
    digest(await readFile("spikes/harmony-runtime/iab/Index.ets", "utf8")),
  );
  expect(port.relation).toBe("partial");
  expect(evidence.commit).toMatch(/^[0-9a-f]{40}$/);
  expect(port.provenance).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        url: "https://registry.npmjs.org/%40iabtechlabtcf%2Fcore/1.5.21",
        sourceVersion: "1.5.21",
      }),
      expect.objectContaining({
        url:
          "https://raw.gitcode.com/CPF-ApplicationTPC/ohos_iabtcf/raw/" +
          evidence.commit +
          "/library/oh-package.json5",
        sourceVersion: "1.0.0-" + evidence.commit.slice(0, 7),
      }),
    ]),
  );
});

it.each([
  "wrong package",
  "wrong host",
  "range as version",
  "outside target range",
  "missing detail",
  "ambiguous details",
])("rejects resealed OHPM target provenance with %s", async (fault) => {
  const root = await fixture();
  await mutate<KnowledgeSnapshot>(
    root,
    knowledge,
    (data) => {
      const record = data.records.find(
        (r) => r.target?.name === "@ohos/axios",
      )!;
      const detail = record.provenance.find((p) =>
        p.url.startsWith("https://ohpm.openharmony.cn/"),
      )!;
      switch (fault) {
        case "wrong package":
          detail.url = detail.url.replace("axios", "crypto-js");
          break;
        case "wrong host":
          detail.url = detail.url.replace("ohpm.openharmony.cn", "example.org");
          break;
        case "range as version":
          detail.sourceVersion = "^2.2.15";
          break;
        case "outside target range":
          detail.sourceVersion = "3.0.0";
          break;
        case "missing detail":
          record.provenance = record.provenance.filter((p) => p !== detail);
          break;
        case "ambiguous details":
          record.provenance.push({
            ...detail,
            url: detail.url.replace("axios", "crypto-js"),
          });
          break;
      }
    },
    true,
  );
  const result = run(root);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("OHPM target identity mismatch");
});

it("matches the bundled OHPM releases to observed package versions and declared licenses", async () => {
  const snapshot = importKnowledge(await readFile(knowledge, "utf8"));
  const observations = JSON.parse(
    await readFile(
      "docs/evidence/registry-observations-2026-12-12.json",
      "utf8",
    ),
  );
  const releases = snapshot.records.filter(
    (record) => record.availability === "ohpm-release",
  );
  expect(releases.map((record) => record.target!.name).sort()).toEqual([
    "@ohos/axios",
    "@ohos/crypto-js",
  ]);
  for (const record of releases) {
    const detail = record.provenance.find((p) =>
      p.url.startsWith("https://ohpm.openharmony.cn/"),
    )!;
    expect(observations.ohpm).toContainEqual(
      expect.objectContaining({
        package: record.target!.name,
        version: detail.sourceVersion,
        declaredLicense: detail.license,
        status: "release-observed",
        compatibility: "unknown",
      }),
    );
  }
});
