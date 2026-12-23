# ArkCompat

[简体中文](README.md) · [English](README.en.md)

[![npm version](https://img.shields.io/npm/v/@arkcompat/cli.svg)](https://www.npmjs.com/package/@arkcompat/cli)
[![GitHub Release](https://img.shields.io/github/v/release/hu-qi/arkcompat)](https://github.com/hu-qi/arkcompat/releases/tag/v0.2.0)
[![CI](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml/badge.svg)](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.13%20%7C%7C%20%3E%3D24-brightgreen.svg)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**ArkCompat** is an offline static compatibility scanner and CLI for HarmonyOS (**ArkTS** / **ArkWeb**) migrations. Without installing target dependencies or executing project scripts, it analyzes multi-ecosystem dependency graphs and source API calls, matches versioned HarmonyOS rules, and queries verified NPM↔OHPM replacement knowledge to produce deterministic migration assessments.

---

## Highlights

- **Zero-Execution Offline Scanning** — Reads local files only. Never installs dependencies, runs lifecycle scripts (`preinstall`, `postinstall`, `prepare`), executes scanned code, or makes network calls.
- **Multi-Ecosystem Dependency Graph** — Parses **npm (v2/v3)**, **pnpm (v9)**, **Yarn Classic (v1)**, **Yarn Berry (v8)**, and **OHPM (v3)** manifests and lockfiles, verifying locked versions against semver ranges (`mismatch` / unresolved).
- **Accurate Source API Inventory** — Uses the pinned TypeScript 5.9.3 Compiler API to trace default/named/namespace imports, CommonJS `require`, `await import()`, up to 32 levels of `const` aliases, and partial `.ets` syntax while excluding shadowed local bindings.
- **Broad HarmonyOS Rule Coverage** — Ships [harmonyos-api-rules.json](data/rules/harmonyos-api-rules.json) (**1,266** rules) covering **API 12–26**, 68 Node built-in modules (`arkts` + `arkweb`), and 833 unambiguous DOM globals.
- **Evidence-Backed Knowledge & Catalogs** — Bundles [package-compatibility.json](data/knowledge/package-compatibility.json) (**18** records, **16** reviewed mappings) alongside indexes for **5,311** OHPM packages and the **Top 3,000** npm packages.
- **One Engine, Multiple Surfaces** — `@arkcompat/core` powers the CLI, VS Code / Cursor extension, DevEco Studio plugin, local Web viewer, stdio MCP server, and GitHub Actions.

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

### Option 2: Portable release archive (v0.2.0)

Download [`arkcompat-cli-portable.tar.gz`](https://github.com/hu-qi/arkcompat/releases/download/v0.2.0/arkcompat-cli-portable.tar.gz) from [GitHub Releases](https://github.com/hu-qi/arkcompat/releases/tag/v0.2.0) or [AtomGit Releases](https://atomgit.com/huqi/arkcompat/releases/tag/v0.2.0):

```sh
mkdir -p arkcompat-cli && tar -xzf arkcompat-cli-portable.tar.gz -C arkcompat-cli
node arkcompat-cli/dist/index.js --version
```

### Run an Assessment

`@arkcompat/cli` bundles the static rule set and knowledge snapshot so you can run a full assessment out of the box:

```sh
# 1) Build a dependency & API inventory only (all statuses stay unknown)
npx @arkcompat/cli scan ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown > scan.md

# 2) Assess against the bundled rules and knowledge snapshot
PKG_DIR="$(npm root -g)/@arkcompat/cli"
AS_OF="$(node -p "require('$PKG_DIR/data/knowledge/package-compatibility.json').generatedAt")"

arkcompat assess ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules "$PKG_DIR/data/rules/harmonyos-api-rules.json" \
  --knowledge "$PKG_DIR/data/knowledge/package-compatibility.json" \
  --as-of "$AS_OF" \
  --format markdown > assessment.md
```

> See [CLI-NPM.md](docs/CLI-NPM.md) for local `node_modules` usage examples.

---

## CLI Reference & Example

### Commands

| Command | Purpose | Common options |
| --- | --- | --- |
| `scan` | Build a dependency and source API call inventory | `--exclude`, `--format json\|markdown\|sarif\|summary` |
| `api-rules` | Match calls against a local static rule snapshot | `--rules`, `--exclude` |
| `assess` | Combine inventory, rule checks, and replacement knowledge | `--rules`, `--knowledge`, `--as-of`, `--cumulative-api-level`, `--ohpm-registry`, `--format json\|markdown\|summary` |
| `catalog` | Query dependencies in the OHPM/npm cross-link and registry indexes | `--catalog`, `--ohpm-registry`, `--transitive`, `--format markdown\|json` |
| `explain` | Trace evidence for a specific 64-char `finding-id` | `--finding-id` |
| `summarize` | Generate an offline summary from an existing `report.json` | `--format markdown\|json` |

### Source Analysis Example

Running `api-rules` on [source-api](fixtures/developer/source-api) targeting `arkts` / HarmonyOS `6.0.0` / API `20` reports 4 calls:

| Location | Call | Static result |
| --- | --- | --- |
| [imports.ts:7](fixtures/developer/source-api/src/imports.ts#L7) | `fs.readFileSync(…)` | `incompatible` · matches `node:fs` rule |
| [imports.ts:8](fixtures/developer/source-api/src/imports.ts#L8) | `read(…)` | `incompatible` · matches `node:fs/promises` rule ([import alias](fixtures/developer/source-api/src/imports.ts#L2)) |
| [imports.ts:9](fixtures/developer/source-api/src/imports.ts#L9) | `client?.get?.(…)` | `unknown` · `no-exact-rule` |
| [loader.cjs:3](fixtures/developer/source-api/src/loader.cjs#L3) | `makePath(…)` | `unknown` · `no-exact-rule` |

On line 10, a function parameter shadows `read`, so it is excluded from `node:fs/promises`. Static matches carry evidence tier `rule-static`; always verify migrated code on your target device or emulator.

### Troubleshooting & Security Limits

- **Why are most items `unknown` in `scan`?** `scan` is inventory-only; use `api-rules` or `assess` with explicit snapshots.
- **Why are `candidate` records withheld from recommendations?** Unreviewed `candidate` entries require human review and runtime evidence before promotion; summaries report them separately as `candidateHits`.
- **Resource & safety caps**: Source/manifest files are capped at **1 MiB**, root lockfiles at **8 MiB**, aggregate project reads at **32 MiB** (depth ≤ 64, entries ≤ 10,000), rule snapshots at **16 MiB / 20,000 rules**, and knowledge snapshots at **32 MiB / 10,000 records**. Symlinks, special files, and limit violations fail closed; credential-bearing URLs are redacted across JSON, Markdown, and SARIF.

---

## Integrations

| Surface | Getting started | Documentation |
| --- | --- | --- |
| **VS Code / Cursor** | Install [`arkcompat-vscode.vsix`](https://github.com/hu-qi/arkcompat/releases/download/v0.2.0/arkcompat-vscode.vsix), set `arkcompat.nodePath`, and run `ArkCompat: Scan Local Workspace` | [LOCAL-VSCODE.md](docs/LOCAL-VSCODE.md) |
| **Local Web Viewer** | Extract [`arkcompat-web.tar.gz`](https://github.com/hu-qi/arkcompat/releases/download/v0.2.0/arkcompat-web.tar.gz), run `node server.mjs`, and open `http://127.0.0.1:4318` | [LOCAL-REPORT-VIEWER.md](docs/LOCAL-REPORT-VIEWER.md) |
| **MCP Server (stdio)** | Run `@arkcompat/mcp` over stdio (`compat.scan`, `compat.explain`, `compat.summarize`, `compat.query_knowledge`) | [LOCAL-MCP.md](docs/LOCAL-MCP.md) · [MCP-NPM.md](docs/MCP-NPM.md) |
| **DevEco Studio** | Build with `pnpm package:deveco` (tested on macOS arm64 DevEco Studio 26.0.0.865) | [DEVECO-FEASIBILITY.md](docs/DEVECO-FEASIBILITY.md) |
| **GitHub Actions** | Use `.github/actions/arkcompat-scan` and consume `report-path` | [LOCAL-CI-ACTION.md](docs/LOCAL-CI-ACTION.md) |

---

## Architecture & Data Flow

```text
Input                                      Core Engine                            Output
manifest + lockfile + sources  ──┐
target profile                 ──┼──►  @arkcompat/core  ──►  canonical JSON ──►  CLI / npm
rule / knowledge snapshots     ──┘     ├─ dependency graph    (schema 0.12.0)   ├─ VS Code / Cursor
                                       ├─ source API inventory ├─ Markdown      ├─ DevEco Studio
                                       ├─ static rule matching └─ SARIF         ├─ Web viewer
                                       ├─ assess                                  ├─ MCP stdio
                                       └─ explain / summarize                    └─ GitHub Actions

@arkcompat/contracts   shared TypeScript types and JSON Schemas
@arkcompat/knowledge   snapshot validation, query, canonical export & OHPM evidence projection
```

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
│   ├── rules/       harmonyos-api-rules.json (1,266 rules)
│   ├── knowledge/   package-compatibility.json (18 records)
│   └── catalog/     full OHPM index (5,311) & npm Top-3000 cross-reference
├── fixtures/        regression & protocol fixtures (not an accuracy benchmark)
├── scripts/         rule extraction, catalog collection, docs/snapshot/release verification
├── tests/           65 test files (733 tests)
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
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) before submitting changes. When reporting false positives or missed APIs in [Issues](https://github.com/hu-qi/arkcompat/issues), include a sanitized minimal reproduction, target runtime, HarmonyOS release, and API level.

## License & Trademarks

Original contributions are licensed under the [MIT License](LICENSE); third-party materials retain their own terms. ArkCompat is an independent community project. HarmonyOS, DevEco Studio, ArkTS, and ArkUI are trademarks of their respective owners and appear solely to identify compatibility targets.
