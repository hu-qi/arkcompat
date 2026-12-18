# ArkCompat

[简体中文](README.md) · English

[![CI](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml/badge.svg)](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

ArkCompat checks JavaScript and TypeScript projects for potential compatibility issues when migrating to ArkTS or ArkWeb on HarmonyOS. It maps dependencies and pinpoints API calls that need review.

## Features

- **Dependency analysis** — Read npm, pnpm, Yarn and OHPM manifests and lockfiles. Check whether locked versions satisfy declared version ranges.
- **API checks** — Trace calls through import aliases and apply static rules for a specific runtime, HarmonyOS release and API level.
- **Reports** — Export an inventory as JSON, Markdown or SARIF for local review, editor integrations and CI.

Scans run locally without installing the target project's dependencies or running its scripts.

## Installation

Use Node.js 22.x (22.13 or later) or 24.x. Download the [portable CLI v0.1.1](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-cli-portable.tar.gz) and run these commands in your download directory.

```sh
mkdir arkcompat-cli
tar -xzf arkcompat-cli-portable.tar.gz -C arkcompat-cli
cd arkcompat-cli
node dist/index.js --version
```

[All downloads and checksums](https://github.com/hu-qi/arkcompat/releases) · [Editor extensions](#integrations) · [Build from source](#contributing)

## Quick start

From the extracted `arkcompat-cli` directory, run the following command. Replace `../my-app` with the path to a directory containing `package.json` or `oh-package.json5`.

```sh
node dist/index.js scan ../my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown > report.md
```

Open `report.md` to see where the project declares dependencies, imports modules and calls APIs. **`scan` only builds an inventory**, so every compatibility status is `unknown`. Use `api-rules` to check the calls against a rule set.

## Usage

### Check API compatibility

Download the [HarmonyOS 6.0 / API 20 rules](https://raw.githubusercontent.com/hu-qi/arkcompat/v0.1.1/data/rules/harmonyos-6.0-api20-rules.json) into `arkcompat-cli` and keep the original filename.

```sh
node dist/index.js api-rules ../my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules harmonyos-6.0-api20-rules.json
```

For the [source-api sample](fixtures/developer/source-api), the JSON output lists four calls when targeting ArkTS.

| Location | Call | Static result |
| --- | --- | --- |
| [imports.ts:7](fixtures/developer/source-api/src/imports.ts#L7) | `fs.readFileSync(…)` | `incompatible` · matches the `node:fs` rule |
| [imports.ts:8](fixtures/developer/source-api/src/imports.ts#L8) | `read(…)` | `incompatible` · matches the `node:fs/promises` rule |
| [imports.ts:9](fixtures/developer/source-api/src/imports.ts#L9) | `client?.get?.(…)` | `unknown` · no matching rule |
| [loader.cjs:3](fixtures/developer/source-api/src/loader.cjs#L3) | `makePath(…)` | `unknown` · no matching rule |

On line 8, `read` is an [alias for the imported `readFile` function](fixtures/developer/source-api/src/imports.ts#L2). On line 10, a function parameter shadows that import, so the scanner excludes that call from the `node:fs/promises` results.

For each match, check `ruleId` and `recommendedAction` in `results`. For an `unknown` result, check `reason`. A value of `no-exact-rule` means no rule matched the call. A value of `missing-api-level` means you need to supply the API level. Static rules cover only a subset of APIs. Test any changes in your target environment.

### View a report

By default, `scan` writes JSON to stdout. Save the inventory to a file and open it in the [local web viewer](docs/LOCAL-REPORT-VIEWER.md).

```sh
node dist/index.js scan ../my-app \
  --runtime arkts --release 6.0.0 --api-level 20 > report.json
```

Exit code `0` means `scan` generated the inventory successfully. Compatibility remains unevaluated. On a fatal error, `scan` exits with code `1`, writes diagnostics to stderr and leaves stdout empty.

### CLI reference

| Command | Purpose | Common options |
| --- | --- | --- |
| `scan` | List dependencies and API calls | `--exclude`, `--format json\|markdown\|sarif\|summary` |
| `api-rules` | Evaluate individual calls against static rules | `--rules`, `--exclude` |
| `explain` | Inspect the evidence for an inventory entry | `--finding-id` |
| `assess` | Combine the inventory with rule results and candidate replacements | `--rules`, `--knowledge`, `--as-of`, `--exclude`, `--format json\|markdown\|summary` |
| `summarize` | Produce an offline executive summary from an existing `report.json` | `--format markdown\|json` |
| `catalog` | Query project dependencies or a package against the npm↔OHPM cross-link and full OHPM registry indexes | `--catalog`, `--ohpm-registry`, `--transitive`, `--format markdown\|json` |

Each command above requires a project directory, `--runtime` and `--release` (`summarize` takes only the report JSON path). Supply `--api-level` separately (see the [API version guide](docs/API-VERSION-GUIDE.md) for API 20 vs. API 26). The CLI accepts `arkts`, `arkweb` and `react-native`. The example rules cover only ArkTS and ArkWeb. Run `node dist/index.js --help` for all options.

### Troubleshooting and limits

- **Why are most entries `unknown`?** `scan` builds an inventory only. Use `assess` with explicit `--rules`, `--knowledge`, and `--as-of` (and `--format summary` for an executive overview). For an existing large `report.json`, run `summarize <report.json>`.
- **What are the file size limits?** Source files and manifests are capped at **1 MiB**, root lockfiles at **8 MiB**, and total project reads at **32 MiB** (symlinks and script execution are always rejected).
- **Why are candidate hits not listed as `recommended-substitute`?** Unreviewed `candidate` entries require human review and runtime evidence before promotion; summaries report them separately as `candidateHits`.

## Architecture and how it works

### Design principles

- **One engine, thin adapters** — dependency resolution, source analysis, rule matching, knowledge lookup and report generation live only in `@arkcompat/core`. The CLI, VS Code/Cursor, DevEco, Web, MCP and GitHub Actions handle argument validation, presentation and process bridging; none of them implements compatibility logic on its own.
- **Evidence first, unknown stays unknown** — a scan only builds a traceable inventory. Without rule or knowledge evidence the status remains `unknown`; a missing same-named OHPM package is never treated as proof of incompatibility. Every finding carries the target profile (runtime, release, API level) and evidence tier. Static results are always `rule-static` and are not a build or device test.
- **Local first, no code execution** — the scanner only reads files. It does not install dependencies, run lifecycle scripts such as `preinstall`, `install`, `postinstall` or `prepare`, or execute scanned source; it makes no network requests and does not upload source or call remote models by default.
- **Determinism** — the same input and pinned snapshots must produce semantically identical results. JSON is the source of truth; Markdown and SARIF are projections of it; knowledge exports use a canonical sorted form.
- **Explicit boundaries** — dynamic syntax, unsupported lockfile structures and incomplete resolution are surfaced as limitations or explicit `unknown` reasons instead of being silently skipped or guessed.

### High-level architecture

```text
Input                                      Core engine                            Output
manifest + lockfile + sources  ──┐
target profile                 ──┼──►  @arkcompat/core  ──►  canonical JSON ──►  CLI
rule / knowledge snapshots     ──┘     ├─ dependency graph    (schema 0.12.0)   ├─ VS Code / Cursor
                                       ├─ source API inventory ├─ Markdown      ├─ DevEco Studio
                                       ├─ static rule matching └─ SARIF         ├─ Web viewer
                                       ├─ assess                                  ├─ MCP
                                       └─ explain                                 └─ CI action

@arkcompat/contracts   shared types and JSON Schemas
@arkcompat/knowledge   snapshot validation, query and canonical export, reused by core, Web and MCP
```

### Data flow

1. **Inventory (`scan`)** — reads manifests, lockfiles and sources and emits canonical JSON with the dependency graph, module references, API call sites and all limitations. Every finding has status `unknown`.
2. **Rule evaluation (`api-rules`)** — applies an explicitly selected local rule snapshot to the same scan, producing per-call static results with `ruleId`, `recommendedAction` and unknown reasons.
3. **Assessment (`assess`)** — combines the inventory, rule results and knowledge candidates, querying the knowledge snapshot at the explicit `--as-of` decision time.
4. **Explanation and projection (`explain` / `formatReport`)** — `explain` reruns the scan for one finding ID and joins its evidence; report adapters project canonical JSON to Markdown or SARIF without changing conclusions.

### Core modules

| Module | Responsibility | Key behavior |
| --- | --- | --- |
| Dependency resolution | Read manifests and lockfiles; build direct/transitive and workspace graphs | Supports npm v2/v3, pnpm v9, Yarn Classic v1, Yarn Berry v8 and OHPM v3; handles aliases, `npm:` aliases, peer/optional/link; validates standard semver declarations against locked versions and exposes `mismatch` or unresolved cases |
| Source analysis | Extract imported bindings and API call sites from JS/TS/ETS | Pinned TypeScript 5.9.3 Compiler API; analyzes only supplied source text, loading no project `tsconfig`, external declarations or registry; lexical symbols separate imports from same-named locals |
| Rule engine | Match versioned rules against the target profile | Rule snapshots 0.1.0 (exact) or 0.2.0 (semver range, `pathMatch`, `kind`, `classification`, `priority`); overlaps resolve by priority, equal-priority conflicts return `ambiguous-rule` |
| Knowledge | Validate, query and export NPM↔OHPM candidate relations | Explicit snapshot and decision time required; exact semver and profile matching; expired, unreviewed or mismatched records are excluded with reasons, and multiple eligible matches are withheld as `ambiguous-match` |
| Reports and explanations | Produce stable JSON/Markdown/SARIF and single-finding explanations | Canonical JSON is the source of truth; Markdown escapes untrusted text, SARIF URI-encodes paths and emits no absolute paths or source excerpts |

### How each stage works

**Dependency resolution** — when both manifests are present, `package.json` takes precedence. If a lockfile cannot be parsed or is incomplete, the report keeps coverage markers such as `declarations-only` and does not claim transitive completeness.

**Source API inventory** — traces default/named/namespace imports, CommonJS `require`, `await import()`, TS `import =`, static member access, optional calls and up to 32 levels of `const` aliases; records access paths such as `["default","get"]`, `["*","readFile"]` and `["readFile"]`, without serializing arguments or source snippets. Same-named imports shadowed by locals are excluded; dynamic keys, mutable aliases and cross-file dataflow produce explicit limitations and stay `unknown`. `.ets` files get partial analysis through a same-length `struct`→`class` normalization and a bounded import-text fallback; no ArkTS type checking is performed, and ArkUI DSL syntax is disclosed as a limitation.

**Static rule matching** — rules match module specifier, member path (`exact` / `prefix` / `module`), call kind (`call` / `construct` / `any`) and runtime, release range and API level bounds. Missing target context, no matched rule and equal-priority overlap each have distinct `unknown` reasons. Results keep every observation and the full denominator; snapshots are limited to 1 MiB and 1,000 rules, and output carries the snapshot ID and SHA-256 of the input UTF-8 bytes. A static match only means a rule matched; test changes in the target environment.

**Knowledge and assessment** — the bundled real-source records are all `candidate` and inactive, so they never produce a replacement recommendation; only synthetic reviewed records exercise recommendation logic. Dependencies declared in `oh-package.json5` never use a same-named npm record (`ohpm-source`). A matched record is metadata only and does not establish verified feature equivalence or a usable replacement.

**Reports and security boundaries** — Markdown and SARIF are finding-oriented projections of the inventory: SARIF results are informational/note only, adding no risk or error severity; credential-bearing URLs are redacted in JSON, Markdown and SARIF. The scanner treats project data as untrusted: it skips internal symlinks and special files; fixed limits (1 MiB per file, 32 MiB aggregate input, directory depth 64, 10,000 visited entries) fail closed with a non-zero exit and no partial report; fatal errors emit stable diagnostics on stderr without echoing private paths or source. Cooperative timeouts are checked at async boundaries and cannot interrupt a synchronous parse already in progress.

### Repository layout

```text
arkcompat/
├── packages/
│   ├── contracts/   types and JSON Schemas (scan / api-rules / knowledge / assessment / explanation)
│   ├── core/        scan orchestration, dependency resolution, source analysis, rules, assessment, reports and explanations
│   ├── knowledge/   snapshot validation, query, canonical export and OHPM evidence projection
│   └── evaluation/  evaluation predictions and metrics
├── apps/
│   ├── cli/         command-line entry point (scan / api-rules / explain / assess, etc.)
│   ├── vscode/      VS Code / Cursor extension
│   ├── deveco/      DevEco Studio plugin
│   ├── web/         local report and knowledge viewer
│   ├── mcp/         local stdio MCP server
│   └── evaluate/    evaluation CLI
├── data/
│   ├── rules/       versioned static rule snapshots
│   └── knowledge/   candidate replacement catalog and provenance snapshots
├── fixtures/
│   └── developer/   regression samples by lockfile format, rules, knowledge and source syntax (not an independent accuracy baseline)
├── tests/           unit, integration, parity, security and stability tests
├── docs/            PRD, architecture, decisions, quality gates, delivery notes and evidence records
├── scripts/         doc validation, data-snapshot and evidence verification, packaging, release and evaluation summary scripts
├── schemas/
│   └── cyclonedx/   CycloneDX 1.5 schema for the runtime SBOM
├── site/            VitePress documentation site
├── spikes/          DevEco plugin and HarmonyOS runtime feasibility spikes (not product code)
├── .github/
│   ├── actions/     reusable arkcompat-scan composite action
│   ├── workflows/   quality / docs / publish workflows
│   └── ISSUE_TEMPLATE/
├── package.json · pnpm-workspace.yaml · tsconfig.base.json · eslint.config.mjs · vitest.config.mjs
└── AGENTS.md · README.md · ROADMAP.md · CONTRIBUTING.md · LICENSE
```

`dist/`, `coverage/` and `node_modules/` are build or generated artifacts and are not listed. Samples under `fixtures/` are for regression and format validation only; they do not measure real-world accuracy. Current capability boundaries, unimplemented items and verification evidence are listed in the [engineering delivery notes](docs/ENGINEERING-DELIVERY.md) and the [capability gap matrix](docs/CAPABILITY-GAP-MATRIX.md).

## Integrations

| Integration | Getting started |
| --- | --- |
| [VS Code / Cursor](docs/LOCAL-VSCODE.md) | Install the [VSIX](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-vscode.vsix), set `arkcompat.nodePath` in User Settings and run `ArkCompat: Scan Local Workspace`. |
| [DevEco Studio](docs/DEVECO-FEASIBILITY.md) | Select `Install Plugin from Disk` and choose the [plugin ZIP](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-deveco.zip). Tested with DevEco Studio 26.0.0.865 on macOS arm64. |
| [Web](docs/LOCAL-REPORT-VIEWER.md) | Extract the [viewer](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-web.tar.gz) into its own directory. Run `node server.mjs`, open `http://127.0.0.1:4318` and import the inventory. |
| [MCP](docs/LOCAL-MCP.md) | Build from source, then start the local server with `--workspace` pointing to the directory it may access. |
| [GitHub Actions](docs/LOCAL-CI-ACTION.md) | Use the repository's composite action and read the JSON inventory from its `report-path` output. |

## Documentation

- Supported lockfile formats include [npm v2/v3](docs/NPM-LOCKFILES.md), [pnpm v9](docs/PNPM-LOCKFILES.md), [Yarn Classic v1](docs/YARN-LOCKFILES.md), [Yarn Berry v8](docs/YARN-BERRY-LOCKFILES.md) and [OHPM v3](docs/OHPM-LOCKFILES.md). If both manifests are present, `package.json` takes precedence. See [OHPM projects](docs/OHPM-MANIFESTS.md).
- [Source analysis](docs/SOURCE-API-INVENTORY.md) and [static rules](docs/LOCAL-API-RULES.md) describe supported syntax and matching behavior. The scanner handles a subset of `.ets` syntax and skips ArkTS type checking.
- The [replacement catalog](docs/KNOWLEDGE-SEMANTICS.md) contains candidates only. Check versions, APIs and runtime support before adopting a replacement. See the [knowledge expansion guide](docs/KNOWLEDGE-EXPANSION-GUIDE.md) and [catalog index report](docs/CATALOG-REPORT-2026-12-19.md).
- [API version selection and migration guide](docs/API-VERSION-GUIDE.md) covers HarmonyOS 6.0 / API 20 floor vs. 7.0 / API 26 evaluation targets and SemVer versioning changes.
- [Testing methodology and regression matrix](docs/TESTING-METHODOLOGY.md) documents black-box/white-box checks, negative fixtures, and custom rule/knowledge workflows.
- [Real-world OSS scan report](docs/REAL-WORLD-SCAN-REPORT-2026-12-19.md) records offline scan results and limitations across real open-source repositories.
- [Report formats](docs/REPORT-FORMATS.md) · [Scanner security](docs/SCANNER-SECURITY.md) · [Architecture](docs/ARCHITECTURE.md) · [Roadmap](ROADMAP.md)

## Contributing

Use pnpm 10.34.9 to build from source and run the repository checks.

```sh
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

From the repository root, run the CLI with `node apps/cli/dist/index.js`. To reproduce the example, use `fixtures/developer/source-api` as the project directory and `data/rules/harmonyos-6.0-api20-rules.json` as the rules file.

Report problems in [Issues](https://github.com/hu-qi/arkcompat/issues). For false positives or missed calls, include a minimal example with sensitive data removed, the runtime, HarmonyOS release, API level and expected result. Read the [contribution guide](CONTRIBUTING.md) before submitting changes.

## License and trademarks

Original contributions are available under the [MIT license](LICENSE). Third-party materials retain their own terms. ArkCompat is an independent community project. HarmonyOS, DevEco Studio, ArkTS and ArkUI are trademarks of their respective owners and appear here solely to identify compatibility targets.
