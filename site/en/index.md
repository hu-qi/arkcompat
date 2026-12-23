---
layout: home

hero:
  name: ArkCompat
  text: HarmonyOS Compatibility Scanner & Migration Advisor
  tagline: Deterministic rules + versioned knowledge + MCP & Agent Skills for ArkTS / ArkWeb migrations
  actions:
    - theme: brand
      text: Quick Start
      link: /en/getting-started
    - theme: alt
      text: CLI & Agent Integration
      link: /en/integrations
    - theme: alt
      text: AtomGit
      link: https://atomgit.com/huqi/arkcompat

features:
  - title: Zero-Execution Offline Scanning
    details: Parses npm, pnpm, Yarn, and OHPM manifests/lockfiles and traces API usages with the pinned TypeScript 5.9.3 AST without executing project scripts.
  - title: Broad Rule & Catalog Coverage
    details: Ships 1,266 API rules (API 12–26, 68 Node built-ins, 833 DOM globals), 18 knowledge records, and 5,311 OHPM + Top-3,000 npm catalog indexes.
  - title: Out-of-the-Box & Multilingual
    details: Run npx @arkcompat/cli assess with zero snapshot flags, and export English or Simplified Chinese (--lang zh-CN) Markdown and summary reports.
  - title: Built for Modern AI Agents
    details: Ships MCP tools (compat.assess, compat.catalog) and the portable arkcompat-migration Skill for Codex, Claude Code, AtomCode, and DevEco Code.
---

## Overview

ArkCompat is an offline static analysis toolchain for HarmonyOS (**ArkTS** / **ArkWeb**) migrations. It inspects project dependencies and source API calls, evaluates HarmonyOS API version rules, and recommends verified NPM↔OHPM replacements.

## Current Release (v0.2.1)

- **npm package**: `npx @arkcompat/cli` / `npm install -g @arkcompat/cli`
- **Bundled data**: 1,266 API rules, 18 compatibility records (16 reviewed), 5,311 OHPM packages & Top-3,000 npm cross-reference index
- **Downloads**: [AtomGit Releases](https://atomgit.com/huqi/arkcompat/releases/tag/v0.2.1)

## Next Steps

- [Quick Start](/en/getting-started): Run your first assessment in 5 minutes via `npx @arkcompat/cli`
- [CLI Reference](/en/cli): `assess`, `scan`, `catalog`, `summarize`, and `--lang` options
- [Integrations](/en/integrations): VS Code / Cursor, DevEco Studio, Web viewer, MCP, and Agent Skills
- [Architecture](/en/architecture): Core engine design and data flow
- [Contributing](/en/contributing): How to contribute rules, knowledge, or PRs
