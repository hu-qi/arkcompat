---
layout: home

hero:
  name: ArkCompat
  text: Dependency and API compatibility scanning for HarmonyOS
  tagline: Deterministic rules and versioned knowledge data, with traceable reports
  actions:
    - theme: brand
      text: Quick start
      link: /en/getting-started
    - theme: alt
      text: GitHub
      link: https://github.com/hu-qi/arkcompat

features:
  - title: Dependencies and source, together
    details: Parses npm / pnpm / Yarn lockfiles into partial dependency graphs while an AST pass with symbol resolution records imports, requires, constructors and call sites.
  - title: An explicit target profile
    details: Runtime (arkts / arkweb / react-native), OS release and API level form a concrete target — not a vague "HarmonyOS".
  - title: Traceable conclusions
    details: Every finding carries rule/data versions and evidence locations. When evidence is missing the status is unknown, never an optimistic compatible.
  - title: One engine, many entry points
    details: CLI, VS Code / Cursor, DevEco Studio, a local Web viewer, an MCP server and a CI action all share the same scanner.
---

## What this is

ArkCompat is a compatibility scanning toolchain. It reads your project, produces a reproducible and diffable inventory for a chosen HarmonyOS target, and turns "will this work?" into smaller questions that evidence can answer.

The core stance is **no guessing**. A matching package name does not prove compatibility, and a same-named OHPM package does not prove a usable port. Without evidence the output is `unknown` rather than an optimistic `compatible`.

## Status

Early preview, v0.1.1. The report schema is experimental (0.12.0), default findings are `unknown`, and the replacement knowledge base currently holds candidate records only. See the [scanner scope note](https://github.com/hu-qi/arkcompat/blob/main/docs/SCANNER-SLICE.md) in the repository for the exact boundaries.

## Where to start

- [Quick start](/en/getting-started): produce your first report in five minutes
- [CLI reference](/en/cli): every subcommand and flag
- [Capabilities and limits](/en/capabilities): what is supported and what is deliberately out of scope
- [Integrations](/en/integrations): editors, Web, MCP and CI
- [Contributing](/en/contributing): how to file a reproducible issue or pull request
