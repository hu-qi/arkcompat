---
title: CLI reference
---

# CLI reference

The entry point is `node apps/cli/dist/index.js <command>`; run `pnpm build` first.

## Commands

| Command | Purpose |
| --- | --- |
| `scan <project>` | Produce the deterministic inventory (JSON by default) |
| `api-rules <project>` | Apply a caller-supplied rule snapshot to source API observations |
| `explain <project>` | Explain one finding under the same target profile |
| `assess <project>` | Combine scan, optional rules and an optional knowledge snapshot |
| `knowledge-export <snapshot.json>` | Validate and export a normalized knowledge snapshot |
| `ohpm-evidence <capture.json> <package> <version> <observed-at-utc>` | Turn an OHPM capture into a sourced evidence entry |
| `--version` | Print the version |

## Common flags

| Flag | Meaning |
| --- | --- |
| `--runtime <arkts\|arkweb\|react-native>` | Target runtime, required |
| `--release <x.y.z>` | Target OS release, required |
| `--api-level <integer>` | Optional; accepted explicitly only, never inferred |
| `--timeout-ms <milliseconds>` | Optional scan time budget |

`scan` also accepts `--format json|markdown|sarif`. `assess` accepts `--format json|markdown` plus optional `--rules <snapshot.json>` and `--knowledge <snapshot.json> --as-of <utc>` (the two knowledge flags must appear together).

## scan

```bash
node apps/cli/dist/index.js scan <project> \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format json
```

JSON is the source of truth. Markdown and SARIF are derived from the same inventory and never change a conclusion.

## api-rules

```bash
node apps/cli/dist/index.js api-rules <project> \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules fixtures/developer/api-rules/snapshot.json
```

Rules must be supplied explicitly: either a `0.1.0` exact snapshot or a `0.2.0` version-range snapshot. Default `scan` loads no rules, which is why default findings are `unknown`. The repository ships one ruleset grounded in public documentation for API 20: `data/rules/harmonyos-6.0-api20-rules.json`.

## explain

```bash
node apps/cli/dist/index.js explain <project> \
  --finding-id <sha256> --runtime arkts --release 6.0.0
```

The target profile must match the one that produced the finding, otherwise you get an answer to a different question.

## assess

```bash
node apps/cli/dist/index.js assess <project> \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules fixtures/developer/api-rules/snapshot.json \
  --knowledge fixtures/developer/knowledge/snapshot.json \
  --as-of 2026-11-07T00:00:00Z
```

`--as-of` is the fixed evaluation instant; the current clock is never substituted. An expired or mismatched knowledge snapshot fails explicitly instead of silently returning something that looks valid.

## knowledge-export

```bash
node apps/cli/dist/index.js knowledge-export fixtures/developer/knowledge/snapshot.json
```

Validates schema and semantic constraints, then emits normalized JSON so you can review whether the knowledge content is acceptable to the toolchain.

## ohpm-evidence

```bash
node apps/cli/dist/index.js ohpm-evidence <capture.json> axios 1.7.7 2026-12-14T00:00:00Z
```

Turns one OHPM capture into an evidence entry with source and observation time. It records an observation; it does not assert compatibility from it.
