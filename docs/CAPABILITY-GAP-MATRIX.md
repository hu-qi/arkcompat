# Scanner & Engine Capability Gap Matrix · ArkCompat (Stage 2 / B1)

> **2026-11-29 scope note:** This matrix records implemented limits and potential extensions. Current engineering completion is defined in [Engineering delivery](ENGINEERING-DELIVERY.md); independent labels, formal scores and real-data review are not substituted by engineering tests. Unsupported features remain visible limitations, not claims of implemented support.

**Updated:** 2026-11-12. Maps current implemented capabilities (`packages/core`, `packages/knowledge`, `packages/evaluation`, `apps/*`) against the candidate targets in [TARGET-MATRIX](TARGET-MATRIX.md).

## 1. Dependency & Workspace Resolution Matrix

| Ecosystem / Format | Implemented Today | Verified Evidence | Remaining Gap vs. 2026-12-23 Acceptance |
|---|---|---|---|
| **npm (`package-lock.json` v2/v3, `npm-shrinkwrap.json`)** | Direct & transitive graph projection, hoisted/nested resolution, local links, semver `mismatch`, workspaces (`*`, `**`, `?`, embedded `*`, `[ab]`/`[!a]`, bounded braces & sequences) | `tests/npm-lock.test.ts`, `tests/npm-workspaces.test.ts`, `tests/registry-range.test.ts` | npm v1 lockfiles (`lockfileVersion: 1`), `workspace:*` / `alias` edge nuances, extglobs/negated workspace exclusions (`!pkg`), peer conflict resolution |
| **pnpm (`pnpm-lock.yaml` v9, `pnpm-workspace.yaml`)** | Importer/snapshot graph, peer contexts, alias identity, module-local projection, `*`/`**`/`?`/`[ab]`/`[!a]` & simple sequence workspaces, semver `mismatch` | `tests/pnpm-lock.test.ts`, `tests/pnpm-workspaces.test.ts` | Older pnpm lockfiles (`v5`/`v6`), catalog (`catalog:` / `catalogs:`) specifiers, negated workspace patterns (`!packages/excluded`), `overrides` provenance |
| **Yarn (`yarn.lock` Classic v1 & Berry v8/v10)** | Classic exact/grouped selectors, Berry v8/v10 registry descriptors & workspace projection (incl. merged `devDependencies`, unquoted integer `peerDependencies`, and version-qualified `dependenciesMeta`), workspace discovery (`*`/`**`/`?`/`[ab]`/`[!a]` & simple sequences), semver `mismatch` | `tests/yarn-lock.test.ts`, `tests/yarn-berry.test.ts`, `tests/yarn-workspaces.test.ts` | Berry versions other than 8/10, Classic workspace hoisting (`nohoist`), Yarn `patch:` / `portal:` / `workspace:` protocol resolution |
| **Bun (`bun.lock` v1 JSONC)** | Bounded JSONC comment/trailing-comma stripping, root & nested hoisting lookup, workspace projection (`kind: "bun"`, `bun-lockfile-partial`), semver `mismatch`, redacted non-registry URLs | `tests/bun-lock.test.ts` | Binary `bun.lockb`, Bun `catalog:`/`patch:`/`file:` protocols, `lockfileVersion !== 1` |
| **OHPM (`oh-package.json5`, `oh-package-lock.json5` v3, `build-profile.json5`)** | Root & configured-module declarations, adjacent & unified v3 lock graphs, local HAR path redaction, semver `mismatch` | `tests/ohpm-manifest.test.ts`, `tests/ohpm-lock.test.ts`, `tests/ohpm-modules.test.ts` | `dynamicDependencies` section, nested OHPM module overrides, non-v3 lockfile versions, `parameterFile` version indirection |

## 2. Source / AST / API Analysis Matrix

| Capability | Implemented Today | Verified Evidence | Remaining Gap vs. 2026-12-23 Acceptance |
|---|---|---|---|
| **JS/TS Module References** | ESM `import`/`export`, `import =`, `import type`, literal `import()`, `require()`, `node:*` and bare specifiers | `tests/scan.test.ts`, `tests/source-api.test.ts` | Non-literal/computed dynamic imports (`import(expr)`), `require.resolve()`, `package.json` `exports`/`imports` subpath resolution |
| **Imported Symbol & API Access** | Direct calls, constructors, optional chaining, static brackets, awaited literal imports, bounded `const` aliases (depth 32, cycle guard), `const` object destructures, lexical-shadow-safe Web/Node host globals (`window`, `document`, `navigator`, `localStorage`, `sessionStorage`, `XMLHttpRequest`, `fetch`, `WebSocket`, `history`, `location`, `process`, `Buffer`, `global`, `globalThis`), bounded static CommonJS `module.exports` / `exports` assignments | `tests/awaited-import.test.ts`, `tests/const-alias.test.ts`, `tests/source-api.test.ts` | Computed/mutated/reassigned CommonJS exports (explicitly flagged), non-call property reads (`process.env`), cross-file/barrel re-export tracing, `let` / class-field alias flows |
| **ArkTS (`.ets`) Source Analysis** | `struct` offset-preserving rewrite, direct imported call/constructor attribution, lexical shadow detection, partial syntax recovery | `tests/source-api.test.ts` | ArkUI DSL block analysis, `@ohos.*` / `@kit.*` SDK symbol version checks vs. HarmonyOS 6.0.0+ (API 20+) SDK API levels |

## 3. Rules, Knowledge & Evaluation Matrix

| Capability | Implemented Today | Verified Evidence | Remaining Gap vs. 2026-12-23 Acceptance |
|---|---|---|---|
| **Target-Aware API Rules (`api-rules`)** | `0.1.0` exact `(os, release, runtime, apiLevel, module, path, kind)` and `0.2.0` semver `releaseRange` (`>=6.0.0`), `minApiLevel`/`maxApiLevel`, `exact`/`prefix`/`module` matching, priority precedence, conflict abstention, and sourced public [HarmonyOS 6.0 API 20 ruleset](../fixtures/developer/legacy-data/harmonyos-6.0-api20-rules.json) | `tests/api-rules.test.ts` | Unified integration into `scan` / `explain` / MCP / CI advisor pipeline (`B5`) and broader `@ohos.*` / `@kit.*` SDK symbol-level coverage |
| **Knowledge Base (`@arkcompat/knowledge`)** | Schema `0.1.0`, offline import/query/canonical export, expiry/review/scope/ambiguity exclusions, six sourced public candidates spanning `ohpm-release`, `gitcode-port`, `pure-js`, `missing-port` and `unknown`, plus reviewed-only scan→rules→knowledge→assessment integration | `tests/knowledge-contract.test.ts`, `tests/knowledge-semantics.test.ts`, `tests/assessment.test.ts` | **Zero curated real-world records are reviewed or active**; needs licensed independent review, reviewed records and a deliverable knowledge snapshot (`B4`/`B10`) |
| **Evaluation Harness (`@arkcompat/evaluation`)** | Generic binary evaluator and five label-blind adapters: root declaration, full dependency graph, incompatible API, replacement mapping and missing port; every adapter binds its case and scan/rules/knowledge input hashes | `tests/evaluation.test.ts`, `tests/dependency-predictions.test.ts`, `tests/evaluation-adapters.test.ts` | Needs licensed independent holdout labels, a frozen evaluation manifest, formal scoring and adjudication (`B8`/`D1`–`D3`) |

## 4. Priority Engineering Sequence (for `B2`–`B9`)

1. **CommonJS export inventory (`B2`, static slice implemented)**: Bounded static
   tracking for `module.exports` and `exports.member` with explicit uncertainty
   for dynamic names, mutation, reassignment and shadowing is implemented in
   `packages/core/src/source.ts`. Cross-file/barrel re-export resolution remains
   explicitly unanalyzed.
2. **Unified scan-to-classification coverage (`B3`, `B5`)**: Expand the sourced
   HarmonyOS 6.0.0+ API 20 rule set and integration coverage for the frozen
   target profiles; keep conflict precedence and unknown propagation visible.
3. **5-way missing-port classifier & verified public-metadata knowledge pipeline (`B4`, `B6`, `B7`)**: Enforce strict provenance, review gating, and zero name-absence-to-missing fallacy.
4. **Five label-blind evaluation adapters and holdout isolation (`B8`, `B9`)**: Adapters are implemented; obtain licensed labels and a frozen manifest before formal scoring.

## 5. Commercial-Readiness Update · 2026-12-27

The table above captures the original `2026-11-12` Stage 2 baseline. As of `2026-12-27`, the following gaps are closed in `packages/core`, `apps/*`, `data/*`, and `scripts/*`:

| Area | Implemented on `2026-12-27` | Still Open / External Gate |
| --- | --- | --- |
| **pnpm & Lockfiles** | pnpm v6/v9–v12 (including two-document YAML headers and `catalog:` / `catalog:<name>` resolution) | Yarn Berry v10, npm v1, `dynamicDependencies` / `parameterFile`, negated workspace exclusions |
| **Source / Alias Resolution** | Flow `.js` fallback, `.d.ts` skip, ArkTS API 12+ `import lazy`, `tsconfig`/`jsconfig`/`babel.config.js` (`module-resolver`) + `baseUrl: "./"` `src/*`, Node.js `package.json` `"imports"` `#subpath` conditional maps | Non-literal `import(expr)`, cross-file barrel tracing, full ArkUI DSL type-checking |
| **Rules & Knowledge** | Active `data/rules/harmonyos-api-rules.json` (**2,219** rules) & `data/knowledge/package-compatibility.json` (**802** total / **800** reviewed / **2** candidates; negative controls `zod`, `axios.isCancel`, `fuse.js@7.x`, and `jotai@2.12.5` preserved; **38** new/updated entries API 26 device-verified across six probes) | Native API 20 physical-device execution, edge APIs & broader ecosystem coverage; independent human reviewer sign-off |
| **Advisory Triage & Plans** | `advisoryTriage` multi-source reverse BFS (`graph-taint` with build-tool/watcher stop-list and `ts-jest` `dev-tooling` rule), offline `manifest-static`, `namespace-pattern`, `section-scope`, and P0–P4 `compat.plan` | Advisory output is explicitly non-verified and never overrides deterministic rule/KB verdicts |
| **Multi-Entry & Scale** | Standalone bundled `data/` in CLI/MCP npm packagers, 8 MCP tools (`compat.assess`, `compat.plan`, `compat.triage`, `compat.catalog`, etc.), in-worker assessment + `>4 MiB` auto-compaction for mega-repos, `assess --format sarif`, VS Code `arkcompat.assessLocal`, CI `mode: assess` + `fail-on-incompatible`, Web dual-format viewer | DevEco macOS strict `codesign` detritus on local `/Applications/DevEco-Studio.app`, Windows/Linux host packaging runs, marketplace publishing, license/trademark/data-import approvals |

See [Commercial Readiness Assessment (2026-12-27)](COMMERCIAL-READINESS-2026-12-27.md) for verified counts and remaining owner-only items.
