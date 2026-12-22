import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = "fixtures/developer/benchmark-v1";
const knowledge = "fixtures/developer/legacy-data/curated-provenance-snapshot.json";
const rules = "fixtures/developer/legacy-data/harmonyos-6.0-api20-rules.json";
const asOf = "2026-12-13T23:59:59Z";
const out = process.argv[2];
if (!out || process.argv.length !== 3)
  throw new Error(
    "Usage: node scripts/benchmark-developer.mjs <new-directory>",
  );

const inputs = JSON.parse(readFileSync(join(root, "inputs.json"), "utf8"));
for (const [file, hash] of Object.entries(inputs)) {
  if (createHash("sha256").update(readFileSync(file)).digest("hex") !== hash)
    throw new Error("Benchmark v1 input changed: " + file);
}
mkdirSync(out, { mode: 0o700 });
const pairs = [];
for (const [id, command, project, ...extra] of [
  ["npm", "predict-dependency-graph", "fixtures/developer/npm-graph"],
  ["yarn", "predict-dependency-graph", "fixtures/developer/yarn-berry-graph"],
  ["api", "predict-apis", join(root, "api"), rules],
  ["mapping", "predict-replacements", null, knowledge, asOf],
  ["port", "predict-missing-ports", null, knowledge, asOf],
]) {
  const cases = join(root, id + ".cases.json");
  const predictions = join(out, id + ".predictions.json");
  const raw = execFileSync(process.execPath, [
    "apps/evaluate/dist/index.js",
    command,
    ...(project ? [project] : []),
    cases,
    ...extra,
  ]);
  writeFileSync(predictions, raw, { flag: "wx" });
  pairs.push(join(root, id + ".labels.json"), predictions);
}
const summary = join(out, "summary.json");
execFileSync(
  process.execPath,
  ["scripts/summarize-evaluation.mjs", "--developer", summary, ...pairs],
  { stdio: "inherit" },
);
console.table(JSON.parse(readFileSync(summary, "utf8")).categories, [
  "labeled",
  "tp",
  "fp",
  "fn",
  "tn",
  "abstained",
  "precision",
  "recall",
  "f1",
]);
