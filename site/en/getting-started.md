---
title: Quick Start
---

# Quick Start

## Requirements

- **Node.js `22.13+`** (22 line) or **`24.x`**
- Building from source requires **pnpm `10.34.9`** (`corepack enable` recommended)

## Option 1: Run from npm (Recommended)

`@arkcompat/cli` bundles the 1,266 API rules, 18 compatibility records, and 5,311-package OHPM registry index, so you can assess a project with zero snapshot flags:

```bash
# Run full assessment and export Markdown (supports --lang en or --lang zh-CN)
npx @arkcompat/cli assess ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown > assessment.md

# Or install globally
npm install -g @arkcompat/cli
arkcompat assess ./my-app --runtime arkts --release 7.0.0 --api-level 26 --cumulative-api-level --format summary
```

You can also run `scan --assess` directly:

```bash
arkcompat scan ./my-app --runtime arkts --release 6.0.0 --api-level 20 --assess --format markdown
```

## Option 2: Build from Source

```bash
git clone https://atomgit.com/huqi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

## Explain a Finding or Query the Catalog

```bash
node apps/cli/dist/index.js explain fixtures/developer/source-api \
  --finding-id <sha256> --runtime arkts --release 6.0.0 --api-level 20

npx @arkcompat/cli catalog axios --ohpm-registry data/catalog/ohpm-registry-index.json
```

## Exit Codes

| Exit code | Meaning |
| --- | --- |
| `0` | Scan or assessment completed successfully |
| `1` | Fatal error: diagnostics written to stderr, stdout remains empty |

## Next Steps

- [CLI Reference](/en/cli): All subcommands and `--lang` / `--assess` / `--exclude` flags
- [Integrations](/en/integrations): MCP Server, Agent Skills (Codex / Claude Code / AtomCode / DevEco Code), editor plugins, and CI
