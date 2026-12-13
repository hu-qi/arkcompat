import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

const fixture = "fixtures/developer/evaluation";
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function setup() {
  const root = await mkdtemp(join(tmpdir(), "arkcompat-summary-test-"));
  roots.push(root);
  return {
    root,
    summary: join(root, "summary.json"),
    labels: join(fixture, "labels.json"),
    predictions: join(fixture, "predictions.json"),
  };
}

function run(mode: string, output: string, ...pairs: string[]) {
  return spawnSync(
    process.execPath,
    ["scripts/summarize-evaluation.mjs", mode, output, ...pairs],
    {
      encoding: "utf8",
      timeout: 10000,
    },
  );
}

it("sums counts before calculating F1 and gives the same output in either dataset order", async () => {
  const { root, summary, labels, predictions } = await setup();
  const labelsB = join(root, "labels-b.json");
  const predictionsB = join(root, "predictions-b.json");
  const prior = JSON.parse(await readFile(labels, "utf8"));
  const projected = JSON.parse(await readFile(predictions, "utf8"));
  await writeFile(
    labelsB,
    JSON.stringify({
      ...prior,
      datasetId: "developer-second",
      cases: prior.cases.slice(0, 2),
    }),
  );
  await writeFile(
    predictionsB,
    JSON.stringify({
      ...projected,
      datasetId: "developer-second",
      predictions: [
        { id: "api-positive", actual: "positive" },
        { id: "api-negative", actual: "positive" },
      ],
    }),
  );

  const first = run(
    "--developer",
    summary,
    labels,
    predictions,
    labelsB,
    predictionsB,
  );
  expect(first).toMatchObject({ status: 0, stderr: "" });
  const result = await readFile(summary, "utf8");
  expect(JSON.parse(result)).toMatchObject({
    origin: "developer-fixture",
    acceptance: "not-adjudicated",
    independence: "unverified",
    categories: {
      api: {
        labeled: 4,
        tp: 1,
        fp: 1,
        fn: 1,
        tn: 0,
        abstained: 2,
        positivePredictions: 2,
        positivePredictionRate: 0.5,
        abstentionRate: 0.5,
        precision: 0.5,
        recall: 0.5,
        f1: 0.5,
        falsePositiveRate: 0.5,
      },
      "missing-port": {
        labeled: 1,
        fn: 1,
        precision: null,
        f1: 0,
        abstentionRate: 1,
        positivePredictionRate: 0,
      },
    },
  });
  const reverse = join(root, "reverse.json");
  expect(
    run("--developer", reverse, labelsB, predictionsB, labels, predictions)
      .status,
  ).toBe(0);
  expect(await readFile(reverse, "utf8")).toBe(result);
});

it("rejects duplicated denominators and developer or unbound labels in holdout mode", async () => {
  const { root, summary, labels, predictions } = await setup();
  const external = join(root, "external.json");
  await writeFile(
    external,
    JSON.stringify({
      ...JSON.parse(await readFile(labels, "utf8")),
      origin: "external-unverified",
    }),
  );

  for (const [mode, files, diagnostic] of [
    [
      "--developer",
      [labels, predictions, labels, predictions],
      "Duplicate dataset ID",
    ],
    ["--holdout", [labels, predictions], "origin or frozen holdout binding"],
    ["--holdout", [external, predictions], "origin or frozen holdout binding"],
  ] as const) {
    const result = run(mode, summary, ...files);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(diagnostic);
    await expect(readFile(summary)).rejects.toMatchObject({ code: "ENOENT" });
  }
});

it("requires the label-side binding to match the prediction when summarizing a holdout", async () => {
  const { root, summary } = await setup();
  const inputs = "fixtures/developer/dependency-evaluation";
  const predictionFile = join(root, "prediction.json");
  const labelFile = join(root, "labels.json");
  const predicted = spawnSync(
    process.execPath,
    [
      "apps/evaluate/dist/index.js",
      "predict-dependencies",
      "fixtures/developer/inventory",
      join(inputs, "cases.json"),
    ],
    { encoding: "utf8", timeout: 10000 },
  );
  expect(predicted.status).toBe(0);
  await writeFile(predictionFile, predicted.stdout);
  const binding = JSON.parse(predicted.stdout).binding;
  const labels = {
    ...JSON.parse(await readFile(join(inputs, "labels.json"), "utf8")),
    origin: "external-unverified",
    binding,
  };
  await writeFile(labelFile, JSON.stringify(labels));
  expect(run("--holdout", summary, labelFile, predictionFile).status).toBe(0);
  expect(JSON.parse(await readFile(summary, "utf8"))).toMatchObject({
    acceptance: "not-adjudicated",
    independence: "unverified",
    categories: { "root-dependency": { labeled: 3, f1: 1 } },
  });

  await writeFile(
    labelFile,
    JSON.stringify({
      ...labels,
      binding: { ...binding, casesSha256: "0".repeat(64) },
    }),
  );
  const rejected = join(root, "rejected.json");
  expect(run("--holdout", rejected, labelFile, predictionFile)).toMatchObject({
    status: 1,
    stderr: "Evaluation failed for dataset pair 1.\n",
  });
  await expect(readFile(rejected)).rejects.toMatchObject({ code: "ENOENT" });
});

it("keeps legacy knowledge pairs readable but requires a common decision time for holdout batches", async () => {
  const { root, summary, labels, predictions } = await setup();
  const source = JSON.parse(await readFile(labels, "utf8"));
  const result = JSON.parse(await readFile(predictions, "utf8"));
  async function pair(datasetId: string, asOf?: string) {
    const binding = {
      scope: "missing-port",
      casesSha256: "a".repeat(64),
      knowledgeSha256: "b".repeat(64),
      asOf,
    };
    const left = join(root, datasetId + "-labels.json");
    const right = join(root, datasetId + "-predictions.json");
    await writeFile(
      left,
      JSON.stringify({
        ...source,
        datasetId,
        origin: "external-unverified",
        binding,
        cases: source.cases.slice(-1),
      }),
    );
    await writeFile(
      right,
      JSON.stringify({
        ...result,
        datasetId,
        binding,
        predictions: result.predictions.slice(-1),
      }),
    );
    return [left, right];
  }
  const legacy = await pair("legacy");
  expect(
    spawnSync(process.execPath, [
      "apps/evaluate/dist/index.js",
      ...legacy,
      join(root, "legacy-score"),
    ]).status,
  ).toBe(0);
  expect(run("--holdout", summary, ...legacy).stderr).toContain(
    "frozen holdout binding",
  );
  const first = await pair("early", "2026-12-13T09:00:00Z");
  const second = await pair("late", "2026-12-14T09:00:00Z");
  expect(run("--holdout", summary, ...first, ...second).stderr).toContain(
    "Cannot combine",
  );
  expect(run("--holdout", summary, ...first).status).toBe(0);
});

it("separates rejected replacements from recommendations and missing predictions", async () => {
  const { root, summary, labels, predictions } = await setup();
  const source = JSON.parse(await readFile(labels, "utf8"));
  const projected = JSON.parse(await readFile(predictions, "utf8"));
  const left = join(root, "mapping-labels.json");
  const right = join(root, "mapping-predictions.json");
  const cases = [
    { id: "eligible", expected: "positive" },
    { id: "invalid", expected: "negative" },
    { id: "unresolved", expected: "positive" },
    { id: "omitted", expected: "negative" },
  ].map((item) => ({ ...item, category: "replacement-mapping" }));
  await writeFile(left, JSON.stringify({ ...source, cases }));
  async function score(output: string, actual: string[]) {
    await writeFile(
      right,
      JSON.stringify({
        ...projected,
        predictions: actual.map((value, index) => ({
          id: cases[index]!.id,
          actual: value,
        })),
      }),
    );
    expect(run("--developer", output, left, right).status).toBe(0);
    return JSON.parse(await readFile(output, "utf8")).categories[
      "replacement-mapping"
    ];
  }
  expect(await score(summary, Array(4).fill("negative"))).toMatchObject({
    labeled: 4,
    coverage: 1,
    abstentionRate: 0,
    positivePredictions: 0,
    positivePredictionRate: 0,
    precision: null,
  });
  expect(
    await score(join(root, "mixed.json"), ["positive", "positive", "unknown"]),
  ).toMatchObject({
    labeled: 4,
    tp: 1,
    fp: 1,
    fn: 1,
    abstained: 2,
    missingPredictions: 1,
    abstentionRate: 0.5,
    positivePredictions: 2,
    positivePredictionRate: 0.5,
    precision: 0.5,
  });
});
