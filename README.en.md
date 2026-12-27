# ArkCompat

[简体中文](README.md) · [English](README.en.md)

[![npm version](https://img.shields.io/npm/v/@arkcompat/cli.svg)](https://www.npmjs.com/package/@arkcompat/cli)
[![AtomGit Release](https://img.shields.io/badge/release-v0.2.1-blue.svg)](https://atomgit.com/huqi/arkcompat/releases/tag/v0.2.1)
[![CI](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml/badge.svg)](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.13%20%7C%7C%20%3E%3D24-brightgreen.svg)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**ArkCompat** is an offline static compatibility scanner and CLI for HarmonyOS (**ArkTS** / **ArkWeb**) migrations. Without installing target dependencies or executing project scripts, it analyzes multi-ecosystem dependency graphs and source API calls, matches versioned HarmonyOS rules, and queries NPM↔OHPM replacement knowledge to produce deterministic migration assessments.

---

## Highlights

- **Zero-Execution Offline Scanning** — Reads local files only. Never installs dependencies, runs lifecycle scripts (`preinstall`, `postinstall`, `prepare`), executes scanned code, or makes network calls.
- **Multi-Ecosystem Dependency Graph** — Parses **npm (v2/v3)**, **pnpm (v6/v9–v12, incl. two-document headers, `patch_hash` & `catalog:`)**, **Yarn Classic (v1)**, **Yarn Berry (v8/v10, incl. workspace projection)**, **Bun (`bun.lock` v1 JSONC)**, and **OHPM (v3)** manifests and lockfiles, verifying locked versions against semver ranges (`mismatch` / unresolved).
- **Accurate Source API Inventory** — Uses the pinned TypeScript 5.9.3 Compiler API to trace default/named/namespace imports, CommonJS `require`, `await import()`, up to 32 levels of `const` aliases, partial `.ets` & HarmonyOS API 12+ `import lazy` syntax, Flow `.js` fallback, and `tsconfig`/`jsconfig`/`babel.config.js` internal aliases (skipping `.d.ts`).
- **Broad HarmonyOS Rule Coverage** — Ships [harmonyos-api-rules.json](data/rules/harmonyos-api-rules.json) (**2,219** rules) with target pre-filtering and module indexing across **API 12–26**, 68 Node built-in modules (`arkts` + `arkweb`), and 833 unambiguous DOM globals.
- **Evidence-Backed Knowledge & Catalogs** — Bundles [package-compatibility.json](data/knowledge/package-compatibility.json) (**802** records: **800** reviewed mappings, **2** unreviewed candidates) alongside indexes for **5,311** OHPM packages and the **Top 3,000** npm packages.
- **Structural Advisory Triage (Separated from Verified Results)** — Optional `advisoryTriage` (enabled by default in CLI and MCP) adds multi-source reverse-BFS `graph-taint` chains, safe offline `node_modules` `manifest-static` signals, `namespace-pattern` rules, and `devDependencies` `section-scope` separation inside P0–P4 migration plans without ever overriding verified results.
- **One Engine, Multiple Surfaces** — `@arkcompat/core` powers the CLI, VS Code / Cursor extension, DevEco Studio plugin, local Web viewer, stdio MCP server (`compat.assess` / `compat.plan` / `compat.triage` / `compat.catalog`), and CI workflows.

---

## Installation & Quick Start

Requires **Node.js `22.13+`** or **`24.x`**.

### Option 1: Install or run from npm (Recommended)

```sh
# Run directly with npx
npx @arkcompat/cli --version

# Or install globally
npm install -g @arkcompat/cli
arkcompat --version
```

### Option 2: Portable release archive (v0.2.1)

Download [`arkcompat-cli-portable.tar.gz`](https://atomgit.com/huqi/arkcompat/releases/download/v0.2.1/arkcompat-cli-portable.tar.gz) from [AtomGit Releases](https://atomgit.com/huqi/arkcompat/releases/tag/v0.2.1):

```sh
mkdir -p arkcompat-cli && tar -xzf arkcompat-cli-portable.tar.gz -C arkcompat-cli
node arkcompat-cli/dist/index.js --version
```

### Run an Assessment

`@arkcompat/cli` bundles the static rule set, knowledge snapshot, and OHPM registry index, so you can run a full assessment out of the box (with `--lang en` or `--lang zh-CN`):

```sh
npx @arkcompat/cli assess ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown > assessment.md
```

You can also pass `--assess` to `scan` (`arkcompat scan ./my-app --runtime arkts --release 6.0.0 --api-level 20 --assess`). See [CLI-NPM.md](docs/CLI-NPM.md) for local `node_modules` examples.

---

## CLI Reference & Example

### Commands

| Command | Purpose | Common options |
| --- | --- | --- |
| `assess` | Combine inventory, rule checks, and replacement knowledge (auto-loads bundled snapshots) | `--rules`, `--knowledge`, `--as-of`, `--cumulative-api-level`, `--ohpm-registry`, `--exclude`, `--format json\|markdown\|summary`, `--lang en\|zh-CN` |
| `scan` | Build a raw dependency and source API call inventory; pass `--assess` for full evaluation | `--assess`, `--exclude`, `--format json\|markdown\|sarif\|summary`, `--lang en\|zh-CN` |
| `api-rules` | Match calls against a local static rule snapshot | `--rules`, `--exclude` |
| `catalog` | Query dependencies in the OHPM/npm cross-link and registry indexes | `--catalog`, `--ohpm-registry`, `--transitive`, `--format markdown\|json` |
| `explain` | Trace evidence for a specific 64-char `finding-id` | `--finding-id` |
| `summarize` | Generate an offline summary from an existing `report.json` | `--format markdown\|json`, `--lang en\|zh-CN` |

### Source Analysis Example

Running `api-rules` on [source-api](fixtures/developer/source-api) targeting `arkts` / HarmonyOS `6.0.0` / API `20` reports 4 calls:

| Location | Call | Static result |
| --- | --- | --- |
| [imports.ts:7](fixtures/developer/source-api/src/imports.ts#L7) | `fs.readFileSync(…)` | `incompatible` · matches `node:fs` rule |
| [imports.ts:8](fixtures/developer/source-api/src/imports.ts#L8) | `read(…)` | `incompatible` · matches `node:fs/promises` rule ([import alias](fixtures/developer/source-api/src/imports.ts#L2)) |
| [imports.ts:9](fixtures/developer/source-api/src/imports.ts#L9) | `client?.get?.(…)` | `unknown` · `no-exact-rule` |
| [loader.cjs:3](fixtures/developer/source-api/src/loader.cjs#L3) | `makePath(…)` | `unknown` · `no-exact-rule` |

On line 10, a function parameter shadows `read`, so it is excluded from `node:fs/promises`. Static matches carry evidence tier `rule-static`; always verify migrated code on your target device or emulator.

### Practical Notes & Safety Limits

- **Verified vs. candidate mappings**: `assess` promotes verified mappings (`reviewed`) directly to `recommended-substitute` while surfacing unverified entries (`candidate`) separately under `candidateHits`, keeping unconfirmed suggestions out of automated recommendations. Use `--exclude` to skip build artifacts or generated directories in large monorepos.
- **Bounded offline reading**: Scans skip symlinks, special files, and `node_modules` by default, enforcing safety caps (per-file source/manifest ≤ **4 MiB**, root lockfile ≤ **32 MiB**, aggregate project reads ≤ **128 MiB**, depth ≤ 64, entries ≤ 50,000; rules ≤ **16 MiB / 20,000**, knowledge ≤ **32 MiB / 10,000**) and redacting credential-bearing URLs across all report formats.

---

## Integrations

| Surface | Getting started | Documentation |
| --- | --- | --- |
| **VS Code / Cursor** | Install [`arkcompat-vscode.vsix`](https://atomgit.com/huqi/arkcompat/releases/download/v0.2.1/arkcompat-vscode.vsix), set `arkcompat.nodePath`, and run `ArkCompat: Scan Local Workspace` | [LOCAL-VSCODE.md](docs/LOCAL-VSCODE.md) |
| **Local Web Viewer** | Extract [`arkcompat-web.tar.gz`](https://atomgit.com/huqi/arkcompat/releases/download/v0.2.1/arkcompat-web.tar.gz), run `node server.mjs`, and open `http://127.0.0.1:4318` | [LOCAL-REPORT-VIEWER.md](docs/LOCAL-REPORT-VIEWER.md) |
| **MCP Server & Agent Skill** | Connect `@arkcompat/mcp` (8 read-only tools incl. `compat.assess`, `compat.plan`, `compat.triage`, `compat.catalog`) and the [arkcompat-migration Skill](skills/arkcompat-migration/SKILL.md) to Codex, Claude Code, AtomCode, or DevEco Code | [AGENT-INTEGRATION.md](docs/AGENT-INTEGRATION.md) · [LOCAL-MCP.md](docs/LOCAL-MCP.md) |
| **DevEco Studio** | Build with `pnpm package:deveco` (tested on macOS arm64 DevEco Studio 26.0.0.865) | [DEVECO-FEASIBILITY.md](docs/DEVECO-FEASIBILITY.md) |
| **GitHub Actions** | Use `.github/actions/arkcompat-scan` and consume `report-path` | [LOCAL-CI-ACTION.md](docs/LOCAL-CI-ACTION.md) |

---

## Architecture & Data Flow

```mermaid
flowchart LR
  subgraph Inputs["Inputs"]
    A1["Manifests / Lockfiles / Source"]
    A2["Target Profile (ArkTS / ArkWeb / API Level)"]
    A3["Rule & Knowledge Snapshots (data/rules, data/knowledge)"]
  end

  subgraph Engine["Core Engine @arkcompat/core"]
    B1["Dependency Graph (npm / pnpm / Yarn / OHPM)"]
    B2["Source API Inventory (TS 5.9.3 AST / .ets)"]
    B3["Rule Matching & Knowledge Assessment (assess)"]
    B4["Canonical JSON (Schema 0.12.0)"]
  end

  subgraph Outputs["Surfaces"]
    C1["CLI / npm (@arkcompat/cli)"]
    C2["Markdown / SARIF / Summary"]
    C3["VS Code / Cursor / DevEco"]
    C4["Web Viewer & MCP Server"]
  end

  A1 --> B1 & B2
  A2 --> B3
  A3 --> B3
  B1 & B2 --> B3 --> B4
  B4 --> C1 & C2 & C3 & C4
```

`@arkcompat/contracts` provides shared TypeScript types and JSON Schemas across all modules, and `@arkcompat/knowledge` handles snapshot validation, querying, and canonical export for core, Web, and MCP.

<details>
<summary>Expand: Core modules and repository layout</summary>

| Module | Responsibility |
| --- | --- |
| **Dependency resolution** | Parses npm/pnpm/Yarn/OHPM manifests and lockfiles; validates semver declarations and flags `mismatch` or `declarations-only` coverage |
| **Source analysis** | Pinned TypeScript 5.9.3 Compiler API over JS/TS/ETS without loading project `tsconfig` or external declarations |
| **Rule engine** | Evaluates `0.1.0` / `0.2.0` rule snapshots by runtime, release range, API level bounds, and priority (`ambiguous-rule` on equal-priority ties) |
| **Knowledge store** | Enforces `--as-of` expiry and review state; skips npm records for `oh-package.json5` dependencies (`ohpm-source`) |
| **Reports** | Canonical JSON as single source of truth; Markdown escapes untrusted text and SARIF emits URI-encoded paths at `note` level |

```text
arkcompat/
├── packages/
│   ├── contracts/   types & JSON Schemas
│   ├── core/        scan, lockfiles, source analysis, rules, assess, reports & explain
│   ├── knowledge/   knowledge validation, query & canonical export
│   └── evaluation/  benchmark predictions & metrics
├── apps/            cli / mcp / vscode / deveco / web / evaluate
├── data/
│   ├── rules/       harmonyos-api-rules.json (2,219 rules)
│   ├── knowledge/   package-compatibility.json (802 records, 800 reviewed)
│   └── catalog/     full OHPM index (5,311) & npm Top-3000 cross-reference
├── fixtures/        regression & protocol fixtures (not an accuracy benchmark)
├── scripts/         rule extraction, catalog collection, docs/snapshot/release verification
├── tests/           66 test files (764 tests)
└── docs/            PRD, architecture, testing methodology, real-world evals & evidence
```

</details>

---

## Documentation

- **Lockfiles & Manifests**: [npm](docs/NPM-LOCKFILES.md) · [pnpm](docs/PNPM-LOCKFILES.md) · [Yarn Classic](docs/YARN-LOCKFILES.md) · [Yarn Berry](docs/YARN-BERRY-LOCKFILES.md) · [OHPM Lockfiles](docs/OHPM-LOCKFILES.md) · [OHPM Manifests](docs/OHPM-MANIFESTS.md)
- **Rules, Knowledge & APIs**: [Source Inventory](docs/SOURCE-API-INVENTORY.md) · [Static Rules](docs/LOCAL-API-RULES.md) · [Knowledge Semantics](docs/KNOWLEDGE-SEMANTICS.md) · [API Version Guide](docs/API-VERSION-GUIDE.md) · [Data Pipeline](docs/DATA-PIPELINE.md)
- **Evaluations & Delivery**: [Real-Project Migration Eval](docs/REAL-PROJECTS-V3-EVAL-2026-12-22.md) · [Real-World OSS Scan Report](docs/REAL-WORLD-SCAN-REPORT-2026-12-19.md) · [Testing Methodology](docs/TESTING-METHODOLOGY.md) · [Engineering Delivery](docs/ENGINEERING-DELIVERY.md) · [Capability Gap Matrix](docs/CAPABILITY-GAP-MATRIX.md)
- **Architecture & Security**: [Architecture](docs/ARCHITECTURE.md) · [Report Formats](docs/REPORT-FORMATS.md) · [Scanner Security](docs/SCANNER-SECURITY.md) · [Roadmap](ROADMAP.md)

---

## Contributing

Building from source requires **pnpm 10.34.9**:

```sh
git clone https://atomgit.com/huqi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) before submitting changes. When reporting false positives or missed APIs in [AtomGit Issues](https://atomgit.com/huqi/arkcompat/issues), include a sanitized minimal reproduction, target runtime, HarmonyOS release, and API level.

## License & Trademarks

Original contributions are licensed under the [MIT License](LICENSE); third-party materials retain their own terms. ArkCompat is an independent community project. HarmonyOS, DevEco Studio, ArkTS, and ArkUI are trademarks of their respective owners and appear solely to identify compatibility targets.
