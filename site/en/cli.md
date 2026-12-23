---
title: CLI Reference
---

# CLI Reference

Invoke any command via `npx @arkcompat/cli <command>`, global `arkcompat <command>`, or `node apps/cli/dist/index.js <command>` from source.

## Commands

| Command | Purpose | Common options |
| --- | --- | --- |
| `assess` | Combine dependency graph, static API rules, and replacement knowledge (auto-loads bundled snapshots when omitted) | `--rules`, `--knowledge`, `--as-of`, `--cumulative-api-level`, `--ohpm-registry`, `--exclude`, `--format json\|markdown\|summary`, `--lang en\|zh-CN` |
| `scan` | Build a raw dependency and source API call inventory; pass `--assess` to evaluate with bundled snapshots | `--assess`, `--exclude`, `--timeout-ms`, `--format json\|markdown\|sarif\|summary`, `--lang en\|zh-CN` |
| `api-rules` | Evaluate API calls against a specific rule snapshot | `--rules`, `--exclude` |
| `catalog` | Query project dependencies or a package against the OHPM/npm catalog indexes | `--catalog`, `--ohpm-registry`, `--transitive`, `--format markdown\|json` |
| `explain` | Trace evidence for a 64-char `finding-id` | `--finding-id` |
| `summarize` | Generate an offline summary from an existing `report.json` | `--format markdown\|json`, `--lang en\|zh-CN` |

## Multilingual Reports (`--lang`)

`assess`, `scan`, and `summarize` accept `--lang en` (default) or `--lang zh-CN` (`zh`), localizing Markdown and Summary headings, tables, and descriptions:

```bash
arkcompat assess ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown --lang zh-CN > report.zh-CN.md

arkcompat summarize ./report.json --format markdown --lang zh-CN
```

## Common Target Profiles

- **HarmonyOS 6.0 / API 20 floor**: `--runtime arkts --release 6.0.0 --api-level 20`
- **HarmonyOS 7.0 / API 26 cumulative**: `--runtime arkts --release 7.0.0 --api-level 26 --cumulative-api-level`
- **ArkWeb runtime**: `--runtime arkweb --release 6.0.0 --api-level 20`
