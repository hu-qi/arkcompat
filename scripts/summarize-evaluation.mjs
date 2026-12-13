import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const evaluator = fileURLToPath(
  new URL("../apps/evaluate/dist/index.js", import.meta.url),
);
const counts = [
  "labeled",
  "positive",
  "negative",
  "tp",
  "fp",
  "fn",
  "tn",
  "abstained",
  "abstainedPositive",
  "abstainedNegative",
  "missingPredictions",
];

function ratio(numerator, denominator) {
  return denominator ? numerator / denominator : null;
}

function metrics(count) {
  const { tp, fp, fn, tn, labeled, positive, negative, abstained } = count;
  const positivePredictions = tp + fp;
  return {
    ...count,
    positivePredictions,
    positivePredictionRate: ratio(positivePredictions, labeled),
    abstentionRate: ratio(abstained, labeled),
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, positive),
    f1: ratio(2 * tp, 2 * tp + fp + fn),
    accuracy: ratio(tp + tn, labeled),
    coverage: ratio(labeled - abstained, labeled),
    falsePositiveRate: ratio(fp, negative),
  };
}

function snapshotIdentity(scanner) {
  return JSON.stringify([
    scanner.version,
    scanner.rules,
    scanner.knowledge,
    scanner.binding?.scope ?? null,
    scanner.binding?.rulesSha256 ?? null,
    scanner.binding?.knowledgeSha256 ?? null,
    scanner.binding?.asOf ?? null,
  ]);
}

function summarize(mode, output, inputs) {
  if (
    !["--developer", "--holdout"].includes(mode) ||
    !output ||
    inputs.length === 0 ||
    inputs.length % 2 !== 0 ||
    inputs.some((path) => path.startsWith("--"))
  )
    throw new Error(
      "Usage: node scripts/summarize-evaluation.mjs --developer|--holdout <new-summary.json> <labels.json> <predictions.json> [...]",
    );

  const expectedOrigin =
    mode === "--holdout" ? "external-unverified" : "developer-fixture";
  const temporary = mkdtempSync(
    join(tmpdir(), "arkcompat-evaluation-summary-"),
  );
  const datasets = new Map();
  const categories = new Map();
  try {
    for (let index = 0; index < inputs.length; index += 2) {
      const pair = join(temporary, String(index));
      try {
        execFileSync(
          process.execPath,
          [evaluator, resolve(inputs[index]), resolve(inputs[index + 1]), pair],
          { stdio: "pipe" },
        );
      } catch {
        throw new Error(`Evaluation failed for dataset pair ${index / 2 + 1}.`);
      }
      const result = JSON.parse(
        readFileSync(join(pair, "results.json"), "utf8"),
      );
      const labels = JSON.parse(
        readFileSync(join(pair, "labels.json"), "utf8"),
      );
      if (
        result.origin !== expectedOrigin ||
        (mode === "--holdout" &&
          (!labels.binding ||
            (labels.binding.knowledgeSha256 && !labels.binding.asOf)))
      )
        throw new Error(
          "Dataset origin or frozen holdout binding does not match the selected mode.",
        );
      if (result.total.labeled === 0)
        throw new Error("Each dataset must contain labeled units.");
      if (datasets.has(result.datasetId))
        throw new Error("Duplicate dataset ID.");

      datasets.set(result.datasetId, {
        datasetId: result.datasetId,
        ...result.inputs,
        recordedScanner: result.recordedScanner,
      });
      const identity = snapshotIdentity(result.recordedScanner);
      for (const [name, observed] of Object.entries(result.categories)) {
        const group = categories.get(name) ?? {
          identity,
          count: Object.fromEntries(counts.map((key) => [key, 0])),
        };
        if (group.identity !== identity)
          throw new Error(
            "Cannot combine different scanner, scope or snapshot identities in a category.",
          );
        for (const key of counts) group.count[key] += observed[key];
        categories.set(name, group);
      }
    }

    const summary = {
      schemaVersion: "0.1.0",
      origin: expectedOrigin,
      acceptance: "not-adjudicated",
      independence: "unverified",
      datasets: [...datasets.keys()].sort().map((id) => datasets.get(id)),
      categories: Object.fromEntries(
        [...categories.keys()]
          .sort()
          .map((name) => [name, metrics(categories.get(name).count)]),
      ),
    };
    writeFileSync(resolve(output), JSON.stringify(summary, null, 2) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

try {
  const [mode, output, ...inputs] = process.argv.slice(2);
  summarize(mode, output, inputs);
} catch (error) {
  console.error(
    error.code
      ? "Could not write or read evaluation summary files."
      : error.message,
  );
  process.exitCode = 1;
}
