---
title: Quick start
---

# Quick start

## Requirements

- Node.js `^22.13.0` (22 line) or `^24`
- pnpm `10.34.9` (pinned via `packageManager`; `corepack enable` is recommended)

The portable CLI and the VSIX **do not bundle Node**: the target machine must provide it. The DevEco plugin uses the IDE's own `tools/node/bin/node`.

## Build from source

```bash
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

`pnpm check` runs formatting, ESLint, production and test type checks, regression tests, JSON Schema validation, CLI/core parity and documentation integrity.

## Produce your first report

```bash
node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0
```

JSON is the default. For a human-readable or CI-consumable rendering:

```bash
node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0 --format markdown > report.md

node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0 --format sarif > report.sarif
```

`--runtime` accepts `arkts` / `arkweb` / `react-native`. `--api-level` is only ever accepted explicitly and is never inferred from the release. A supplied release is scan context, not proof that the SDK was exercised.

## Explain a single finding

Every finding carries a stable sha256 identifier. Pass it back with the same target profile to retrieve the rule, evidence and limitations behind it:

```bash
node apps/cli/dist/index.js explain fixtures/developer/source-api \
  --finding-id <sha256> --runtime arkts --release 6.0.0
```

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | The inventory was produced — **not** a compatibility pass |
| `1` | Fatal error: a diagnostic on stderr, stdout left empty |

## Next

- [CLI reference](/en/cli): every subcommand and flag
- [Capabilities and limits](/en/capabilities): supported inputs, explicit gaps and resource caps
- [Integrations](/en/integrations): editors, Web, MCP and CI
