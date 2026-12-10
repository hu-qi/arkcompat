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
        precision: 0.5,
        recall: 0.5,
        f1: 0.5,
        falsePositiveRate: 0.5,
      },
      "missing-port": { labeled: 1, fn: 1, precision: null, f1: 0 },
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
