---
title: Rules, knowledge and reports
---

# Rules, knowledge and reports

Each of the three data layers has its own contract. Mixing them blurs the line between "what was observed" and "what may be claimed from it".

## Rules

Rules are static judgements: given source observations and a target profile, they produce advisory results at the `rule-static` tier.

- Rules are supplied explicitly via `api-rules --rules <snapshot.json>` or `assess --rules`.
- Both `0.1.0` exact snapshots and `0.2.0` version-range snapshots are accepted.
- Default `scan` loads **no** rules, which is why default findings are `unknown`.
- The repository ships a ruleset grounded in public documentation for API 20, covering Node built-ins and Web/Node host globals under `arkts` / `arkweb`: `data/rules/harmonyos-6.0-api20-rules.json`.

Rule output is advisory: `potential-risk` is not a runtime incompatibility, and `unknown` is not suspiciousness.

## Knowledge

The knowledge base records mappings of the form "can package B carry package A in this target environment", with source/target identifiers, version ranges, mapping kind, covered functionality, status, evidence links, last-verified date, source licence and reviewers.

- The current snapshot holds **6 candidate records** and **no independently reviewed verified mapping**.
- The toolchain performs conservative matching and reports exclusion reasons; it does not generate migration advice from it.
- `knowledge-export` validates schema and semantics before emitting normalized JSON.
- The MCP server and Web viewer can only query one snapshot explicitly selected by the operator at startup; without it they report unavailable.

## Reports

| Format | Purpose |
| --- | --- |
| JSON | The source of truth, schema `0.12.0` (experimental) |
| Markdown | Human-readable summary and detail |
| SARIF | Consumed by IDEs and CI |

All three formats from a single scan agree completely: formatting adds no rules, changes no status and executes no code.

A report carries the target profile, schema and scanner versions, raw counts, stable finding identifiers, rule and data versions, locations, evidence and limitations. Successful reports contain no timestamps and no absolute project root, which makes byte-level comparison possible for identical input.

## Evidence tiers

| Tier | Meaning |
| --- | --- |
| `rule-static` | Static rule inference; nothing built or run |
| `build-verified` | Verified through a build, with toolchain metadata |
| `runtime-verified` | Verified by running on a real device or environment |

Default scanning only produces the first tier. The other two require additional verification adapters and real environments, and are not part of the default flow.

Further reading: [local API rules](https://github.com/hu-qi/arkcompat/blob/main/docs/LOCAL-API-RULES.md), [knowledge semantics](https://github.com/hu-qi/arkcompat/blob/main/docs/KNOWLEDGE-SEMANTICS.md) and [report formats](https://github.com/hu-qi/arkcompat/blob/main/docs/REPORT-FORMATS.md).
