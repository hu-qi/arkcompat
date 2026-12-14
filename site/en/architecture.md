---
title: Architecture
---

# Architecture

In one sentence: **a deterministic scanner written in TypeScript, with every entry point reduced to argument parsing and serialization**. No client may implement its own compatibility logic.

## Data flow

```mermaid
flowchart TD
  A[Manifests / lockfiles / sources] --> B[Dependency resolver]
  A --> C[AST and symbol analyzer]
  B --> D[Normalized evidence graph]
  C --> D
  E[Versioned rules and API matrix] --> F[Classification engine]
  G[Knowledge mappings] --> F
  D --> F
  F --> H[Versioned findings and report schema]
  H --> I[CLI / CI]
  H --> J[VS Code / Cursor]
  H --> K[DevEco adapter]
  H --> L[Web / MCP]
```

## Functional boundaries

1. **Dependency analysis**: manifest and lockfile adapters covering workspace graphs, aliases, peer/optional entries and resolved versions. Transitive completeness is never claimed when a lockfile cannot be parsed.
2. **Source analysis**: JS/TS parsing plus symbol resolution where needed, recording imports and API calls; dynamic patterns are marked unknown. ETS goes through a bounded adapter instead of assuming the TS parser fully understands ArkTS.
3. **Environment profile**: runtime, device form factor, HarmonyOS release/API level, system capabilities and permissions, target build mode.
4. **Rules engine**: stable `ruleId`, applicability predicates, severity and evidence; deterministic precedence, versioned and reproducible.
5. **Knowledge module**: source and target identifiers, exact/semver ranges, mapping kind, covered functionality, status, evidence links, last-verified date, source licence and reviewers.
6. **Verification adapters**: optional compile/test/runtime evidence with toolchain and device/SDK metadata. "Could not verify" is not "compatible".
7. **Report contract**: JSON is the source of truth, SARIF for IDEs and CI, Markdown for humans; the schema version evolves independently of the package version.
8. **AI advisor**: retrieval-constrained explanations and migration suggestions, opt-in and consent-gated, never fabricating a replacement citation and never promoting a suggestion to verified.

## Code layout

| Path | Responsibility |
| --- | --- |
| `packages/contracts` | Public types and JSON Schemas; report schema 0.12.0 |
| `packages/core` | The only scanner: dependency/source parsing, inventory, classification |
| `packages/knowledge` | Validation, conservative matching and export of knowledge metadata |
| `packages/evaluation` | Descriptive evaluation; counts only, no acceptance verdicts |
| `apps/cli` | Argument parsing and serialization |
| `apps/web` `apps/mcp` `apps/vscode` `apps/deveco` | Adapters that reuse the same engine |
| `data/rules` `data/knowledge` | Versioned rules and candidate knowledge data |
| `schemas` `fixtures/developer` | Contracts and developer fixtures |

## Report schema

- The report schema is experimental `0.12.0` and is decoupled from the package version; the Web viewer diagnoses unsupported schema versions.
- Successful reports contain no timestamps and no absolute project root, so identical input produces byte-identical output.
- Finding identifiers are content-derived, which makes `explain` and cross-entry alignment possible; they are not permanent IDs that survive arbitrary edits.

The repository's [architecture document](https://github.com/hu-qi/arkcompat/blob/main/docs/ARCHITECTURE.md) records the full decisions and contract drafts.
