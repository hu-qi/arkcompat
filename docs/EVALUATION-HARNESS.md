# Descriptive evaluation harness · Issue #7 / M5

See the [fixed four-domain developer baseline](BENCHMARK-RESULTS.md) for reproduction commands, counts and limitations.

Private source-run `@arkcompat/evaluation` 0.1.0 provides deterministic **generic binary judgment counts** and a local hashed evidence directory. It does not select/approve an official acceptance rubric, label samples, infer compatibility from inventory, verify independence, authenticate SDK/provenance or decide feature equivalence. Original80%/100% requirements and pending decisions are unchanged. Every result states `acceptance: not-adjudicated` and `independence: unverified`.

## Run the developer-only abstention example

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm evaluate fixtures/developer/evaluation/labels.json fixtures/developer/evaluation/predictions.json /absolute/path/to/a-new-evidence-directory
```

The 3 synthetic binary cases have 3 unknown predictions, 2 positive misses,
0 coverage, 0 recall, 0 accuracy and **null precision**. They are authored
regression data, not independent labels or outputs from a live compatibility
engine. No current accuracy, SDK or acceptance target is claimed.

Each input is strict version0.1.0 JSON, capped at2MiB UTF-8 and10000units. The [label fixture](../fixtures/developer/evaluation/labels.json) and [prediction fixture](../fixtures/developer/evaluation/predictions.json) show the complete shape. IDs must be unique and dataset IDs must agree. Predictions with unlabeled IDs are rejected, so the labeled universe cannot be silently expanded or reduced. Missing predictions count as unknown and remain in the denominator. Invalid extra fields/statuses, malformed JSON and non-UTF-8 input files fail; diagnostics do not reflect local paths or input payloads.

Labels carry a dataset ID, origin (`developer-fixture` or `external-unverified`), declared source/license/author/SDK/target context and a list of exact unit IDs, categories and expected positive/negative labels. Predictions carry the same dataset ID, recorded scanner/rule/knowledge versions and positive/negative/unknown judgments. These strings are **declared metadata**, not authenticated evidence. An external file cannot declare itself independently accepted through this schema.

For replacement and missing-port evaluations, freeze the decision time with
the case manifest and snapshot. Both predictors record the UTC argument
in `binding.asOf`. A record can expire while its snapshot hash stays fixed.
Labels with a binding must match the prediction time exactly. Legacy pairs
that both omit the time remain readable by the scorer. Regenerate them
with a frozen time before using `--holdout`. Summaries reject mixed times
within a category.

Formal label bundles should also pin `binding` to the independently frozen
case and scanner/rule/knowledge digests. The binding has the same strict shape
as the prediction binding. When present, `evaluate()` requires every field to
match the prediction binding exactly and rejects the comparison before
counting if a case, scan report, rules snapshot or knowledge snapshot differs.
The field is optional so the authored developer-count fixtures continue to
exercise generic counting, but a formal acceptance run that omits the
label-side binding remains unadjudicated.

## Generate label-blind predictions

The package exposes five scopes. Each command reads only case inputs and the
explicit scan, rule or knowledge snapshot; expected outcomes, labels and
adjudicator notes are rejected by strict schemas.

| Scope | Command | Bound input |
|---|---|---|
| Root dependency presence | `predict-dependencies <project> <cases.json>` | Case SHA-256 + scan-report SHA-256 |
| Full dependency graph | `predict-dependency-graph <project> <cases.json>` | Case SHA-256 + scan-report SHA-256 |
| Incompatible API | `predict-apis <project> <cases.json> <rules.json>` | Case + scan-report + rules SHA-256 |
| Replacement mapping | `predict-replacements <cases.json> <snapshot.json> <as-of-utc>` | Case + canonical knowledge SHA-256 + UTC `asOf` |
| Missing port | `predict-missing-ports <cases.json> <snapshot.json> <as-of-utc>` | Case + canonical knowledge SHA-256 + UTC `asOf` |

The evaluator rejects a label category that does not match the prediction
binding scope. Missing or duplicate cases and unknown sites remain visible;
an unknown on a positive label counts as a false negative.

For a matching partial replacement, supply the exact capability IDs in
`requiredFeatures`. A listed exclusion yields `negative`, even when another
requested capability is undocumented. With no exclusions, every requested
capability must be explicitly included to yield `positive`. Missing, empty or
partly undocumented requirements yield `unknown`. Keep those cases in the
denominator. Regenerate predictions from frozen inputs when comparing against
earlier runs that treated unlisted capabilities as supported. For version-specific cases, provide `targetVersionRange` alongside
`targetRegistry` and `targetName`. An exact version is also a valid range.
The complete proposed range must fit the matching record's target range.
For example, against `^2.2.15`, version `2.2.15` is in scope. Both `^2.2.14`
and `3.0.0` yield `unknown` before feature checks. The case digest includes
this field. Omitting it retains package-only results, which cannot establish
version-specific accuracy. Empty, malformed and unsatisfiable ranges fail
input validation. Range containment alone does not establish publication,
feature coverage or runtime equivalence.

### Root dependency example

The following example uses an authored [case manifest](../fixtures/developer/dependency-evaluation/cases.json) that contains only case IDs, a target profile, and exact dependency section/name selectors. Generate predictions before supplying the separate [labels](../fixtures/developer/dependency-evaluation/labels.json):

```sh
out=$(mktemp -d)
pnpm --silent evaluate predict-dependencies fixtures/developer/inventory fixtures/developer/dependency-evaluation/cases.json > "$out/predictions.json"
pnpm evaluate fixtures/developer/dependency-evaluation/labels.json "$out/predictions.json" "$out/evidence"
(cd "$out/evidence" && shasum -a 256 -c SHA256SUMS)
```

The canonical scanner runs on the explicitly supplied project. One result is emitted for each unique case: `positive` means that exact root declaration was found in the specified section, and `negative` means the exact tuple was absent from a successful scan. If scanning fails, there is no prediction output. Duplicate IDs/selectors, fields carrying expected outcomes and malformed cases are rejected. This scope does not test version resolution, transitive dependencies, compatibility, substitutes or missing ports.

The prediction file contains the exact case-manifest hash and the canonical scanner JSON hash, plus scanner and snapshot identifiers. It omits package names and paths from the predictions themselves. These digests let an evaluator reproduce the inputs; the score command records them and does not authenticate them. It accepts bound results only against `root-dependency` labels, and rejects a label-side binding that differs in any frozen input digest. The developer fixture reports one true positive and two true negatives, including an absent package and a package in the wrong section. These are regression counts, not measured independent accuracy or a proposed acceptance denominator.

## Counts and denominators

For each category and the whole dataset, all labeled units are counted:

- `tp`: positive prediction on a positive label; `fp`: positive prediction on a negative label.
- `fn`: all positive-label misses, including explicit negative predictions **and unknown/missing predictions**. `abstainedPositive` is a disclosed subset of `fn`.
- `tn`: negative prediction on a negative label. Unknown negative-label units are counted separately in `abstainedNegative`, never as correct negatives.
- `abstained`: all explicit unknowns plus missing predictions; `missingPredictions` discloses the latter subset. `labeled = tp + fp + fn + tn + abstainedNegative`.
- Precision is `tp/(tp+fp)`; recall is `tp/positive`; accuracy is `(tp+tn)/labeled`; coverage is `(labeled-abstained)/labeled`; false-positive rate is `fp/negative`. A zero denominator yields **null**, never a vacuous100% result.

These are descriptive statistics over supplied binary judgments. A zero false-positive count with zero coverage is not proof of safe recommendations. Categories do not establish the official unit of judgment, sample composition, accepted threshold, partial-equivalence policy or minimum sample size. Independent reviewers must still adjudicate the actual dataset, expected classifications, target SDK/runtime and original requirements. There is no threshold/pass flag or automatic Issue closure.

## Local evidence artifacts

The command validates both inputs before creating an output directory. The directory must not exist; inputs are opened as regular non-symlink files and bounded even if growing. Files use exclusive creation and private permission requests (directory0700/files0600, subject to OS semantics). There are no source/script/package executions, registry/model requests, telemetry, uploads or overwrites.

- `labels.json` and `predictions.json`: exact validated input bytes, retained locally.
- `results.json`: deterministic counts, recorded metadata, exact UTF-8 input SHA-256 values and explicit limitations.
- `manifest.json`: SHA-256 values for those three files and unverified/not-adjudicated state.
- `SHA256SUMS`: hashes of the inputs, results and manifest. It does not hash itself or establish authenticity/sign-off.

Repeat runs with identical input bytes create byte-identical artifacts; no wall clock, host path or run ID is invented. Category ordering is stable. Input record ordering/whitespace remains part of the exact byte hashes. The optional API `evaluate(labelText, predictionText)` shares the CLI's count logic and validation.

Inputs/artifacts can contain sensitive or blind labels. Keep them under evaluator-controlled access; this tool does not publish them or certify they are safe to upload. Do not submit blind labels to an AI/model or public CI artifact. Only authored public developer fixtures enter this repository's regression suite. A local process racing output-directory contents is outside the stable-checkout trust boundary; this is not a multi-tenant sandbox. On disk/write failure a partial directory may remain: a successful command and complete manifest/checksums are required, then retry to a new directory after diagnosing the failure.

## Verification and remaining gates

Tests cover mixed errors, category/full denominators, all unknown/missing/empty data, duplicates/extra IDs, false approval fields, explicit external-unverified origin, exact hashes, output no-overwrite, deterministic bundles, symlink/size/UTF-8 failures and the actual built CLI. Evaluation source joins core/knowledge in the existing per-file coverage floors; it is not an independent benchmark denominator.

Rollback by reverting this scoped optional harness/CLI change. No
scan/knowledge schema migration or platform claim changes. The five adapters
are implemented, while the adjudicated rubric, independently labeled holdout,
snapshot/SDK verification, release evidence and real acceptance remain open in
#7/#8, with data/rules prerequisites in #3/#4.

The Linux Node24 quality job also regenerates and verifies the committed **developer-only** example before retaining its explicitly named non-acceptance artifact for14days. This is a checksum/CLI regression gate. It does not load an external or hidden dataset, evaluate scanner accuracy or approve the proposed acceptance formula.

## Combine evaluator-owned datasets

After building the workspace and generating label-blind predictions, an
evaluator can combine multiple frozen pairs locally:

```sh
node scripts/summarize-evaluation.mjs --holdout /private/evaluation/summary.json \
  /private/evaluation/project-a/labels.json /private/evaluation/project-a/predictions.json \
  /private/evaluation/project-b/labels.json /private/evaluation/project-b/predictions.json
```

The command reuses the evaluator's validated reader and counter for each pair.
In holdout mode every label file must declare external origin and include a
binding that matches its predictions. Empty and duplicate datasets are
rejected. Within each category, the scanner version, scope and relevant
rules/knowledge snapshot identities must match. Counts are summed by category
before deriving micro precision, recall and F1. The output also preserves
false-positive counts and rates, abstentions, missing predictions and the exact
input digests. A denominator of zero produces `null`.

For each category the summary reports three distinct rates over **all labeled
units**, after pooling counts across datasets.

- `coverage` counts both positive and negative predictions.
- `positivePredictionRate` divides `positivePredictions` (`tp + fp`) by `labeled`.
  For replacement cases this measures how often the proposed mapping received
  a positive prediction, including false recommendations.
- `abstentionRate` divides `abstained` by `labeled`, including omitted predictions.

For example, rejecting all four proposed mappings gives 100% decision coverage,
0% positive predictions and 0% abstentions. Precision remains `null`. Only an
adjudicator can establish whether the labeled set represents eligible cases
under the proposed minimum coverage rule.

The summary can be reproduced without uploading inputs. The adjudicator still
checks source rights, label independence, whether different dataset IDs describe
overlapping cases, SDK/runtime evidence and how the supplied categories map to
the acceptance rubric. The command records `not-adjudicated` and applies no
pass threshold. Hosted CI exercises only the public developer mode.
