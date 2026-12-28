---
name: arkcompat-migration
description: Analyze JavaScript, TypeScript, Node, or Web projects for HarmonyOS (ArkTS / ArkWeb) compatibility using ArkCompat MCP tools or CLI, recommend verified OHPM replacements, and guide closed-loop code migration and verification. Use whenever migrating npm packages, Node APIs, or DOM globals to HarmonyOS, or when checking API 12-26 compatibility.
---

# ArkCompat HarmonyOS Migration Skill

Use **ArkCompat** as your deterministic compatibility engine when helping developers migrate JavaScript, TypeScript, Node.js, or Web codebases to HarmonyOS (**ArkTS** or **ArkWeb**).

## Available Entry Points

### Option A: MCP Server (`arkcompat-mcp`)
If the `arkcompat` MCP server is connected, prefer its structured tools:
1. `compat.assess` — Full assessment (dependency graph incl. npm / pnpm v6 & v9–v12 two-document, `patch_hash` & `catalog:` / Yarn Classic v1 & Berry v8/v10 / Bun `bun.lock` v1 JSONC / OHPM + static API rules + replacement knowledge + `tsconfig`/`jsconfig`/`babel.config.js`/SvelteKit `$lib`/Node `package.json` `"imports"` `#subpath` alias & `local-internal-module` separation + structural `advisoryTriage` + OHPM registry gap lookup).
2. `compat.plan` — **Compact P0→P4 prioritized migration plan** (`lang: "en" | "zh-CN"`). Call this right after `compat.assess` on large repositories so you do not flood your context window with thousands of flat rows. Includes `advisoryTriageSummary` separating verified conclusions from unreviewed structural triage.
3. `compat.triage` — **Drill into unreviewed structural advisory triage** (`tier?: "graph-taint" | "manifest-static" | "namespace-pattern" | "section-scope"`, `category?`, `limit?`). Returns transitive lockfile taint chains (`via`), offline `node_modules` manifest signals, namespace/scope classifications, and `devDependencies` scope separations for unknown dependencies and API modules.
4. `compat.summarize` — Compact executive summary of the most recent assessment or scan (takes `{}`).
5. `compat.catalog` — Query any npm or OHPM package name (`{ package: "axios" }`) or workspace project (`{ project: ".", includeTransitive?: true }`) against the 5,311-package OHPM registry and Top-3,000 npm cross-reference index.
6. `compat.query_knowledge` — Query exact semver + target profile replacement records (`{ package, version, target }`).
7. `compat.scan` / `compat.explain` — Raw inventory and single-finding evidence trace (`{ findingId }` — 64-char SHA-256 hex).

### Option B: CLI (`@arkcompat/cli`)
If MCP is not configured, run the CLI directly via `npx` or global `arkcompat`:
```sh
npx @arkcompat/cli assess <project> --runtime arkts --release 6.0.0 --api-level 20 --format markdown
```
For HarmonyOS 7.0 / API 26 evaluation with cumulative API-level matching:
```sh
npx @arkcompat/cli assess <project> --runtime arkts --release 7.0.0 --api-level 26 --cumulative-api-level --format markdown
```

## Closed-Loop Migration Workflow

Follow this 4-step loop until all incompatible APIs and unmigrated dependencies are resolved:

1. **Baseline Assessment, Plan & Structural Triage**
   - Run `compat.assess` (or `arkcompat assess`), then call `compat.plan` (`lang: "zh-CN"` or `"en"`) on large projects to get the **P0→P4 prioritized action plan** (plus `advisoryTriageSummary`).
   - Call `compat.triage` with filters (e.g., `tier: "graph-taint"` or `category: "native-addon"`) to inspect why unknown dependencies/APIs were bucketed:
     - `graph-taint`: transitive lockfile path (`via`) reaches a native addon, Electron, RN/Expo, Node server, or reviewed `missing-port` package.
     - `manifest-static`: local offline `package.json` / entry check (`gypfile`/`binding.gyp`, `peerDependencies`, `node:` dep, or zero-dep `pure-js-candidate` vs Node/DOM imports; symlinks skipped).
     - `namespace-pattern`: systematic ecosystem prefixes (`node:*`, `bun:`, `@kit.*`/`@ohos.*`, `@system.*`, `@electron/*`, `@react-native*`, `@tarojs/*`, `@nestjs/*`, `@vitejs/*`, etc.).
     - `section-scope`: packages declared only in `devDependencies`.
   - Check **P0 blockers** (`missing-port` dependencies + top `incompatible` API modules), **P1 verified OHPM substitutes**, **P2 architecture decisions** (unreviewed heuristic: native/Node/Electron/RN-Expo/Web UI/dev-tooling), **P3 pure-JS candidates**, and **P4 unclassified residual unknown**.
   - Ignore `local-internal-module` calls when picking external replacements — those are the project's own `file:`/`workspace:`/`link:` sub-modules or `tsconfig`/`jsconfig`/`babel.config.js` aliases; inspect their source files directly.
   - Always report **verified**, **advisory triage (unreviewed)**, and **unclassified residual unknown** separately — never present heuristic triage as verified compatibility or an approved OHPM replacement.
   - Always verify `externalUnknownApiCalls` vs `localInternalModuleCalls`, and use `exclude` (e.g., `["dist", "test", "coverage"]`) on large monorepos to focus on production source.

2. **Dependency Replacement Selection**
   - **`recommended-substitute` (`reviewed`)**: Adopt the recommended OHPM package (e.g., `axios` → `@ohos/axios`) and check `features.excluded` notes (e.g., replace legacy `CancelToken` with `AbortController`).
   - **`candidate` hints & `compat.catalog`**: When `recommendedAction` surfaces a candidate OHPM target (e.g., `@ohos/ohos_iabtcf`) or `compat.catalog` finds an OHPM match, verify its API surface and `.ets`/ArkTS compatibility before adopting.
   - **Pure JS / Small Utilities**: For small pure-JS helpers with no Node/DOM calls (e.g., `is-buffer`, `fast-deep-equal`, `clsx`, `crc-32`, `colord`, `destr`, `base-64`, `klona`), prefer pure-JS ArkTS-compatible implementations or verified OHPM ports. Watch for **device-verified HarmonyOS runtime gotchas** in `features.excluded`:
     - Bare ArkTS lacks global `atob()` and `URL` (e.g., `jwt-decode@4.0.0` and `@braintree/sanitize-url@7.1.2` threw `ReferenceError` on API 26 device) and unguarded `process.env.NODE_ENV` (e.g., `tiny-invariant@1.3.3`). `jotai@2.12.5` (`esm/vanilla/internals.mjs`) references `import.meta.env` and crashed ArkCompiler `es2abc`.
     - Prefer browser/ESM entries when default entries import Node APIs or `process.env` (`redux@5` `dist/redux.browser.mjs`, `redux@4` `dist/redux.js` UMD, `reselect` `dist/reselect.browser.mjs`, `tailwind-merge@1` `dist/tailwind-merge.mjs`, `lru-cache/dist/esm/browser/index.min.js`, `js-yaml/dist/js-yaml.mjs`).
     - Rename vendored `index.js` files to avoid hvigor duplicate filename error `10311011` (`lodash.throttle`, `lodash.debounce`, `ms`, `bytes`), wrap generic `.mjs` helpers lacking ArkTS typing (`mitt` error `10605999`) via a JS bridge, check `TextEncoder`/`TextDecoder` availability on native API 20 (`re2js@1.1.0` passed on API 26), and verify upstream versions/side effects (`@isrc/fuse.js@1.0.1` is ported from `v6.6.2` and mutates `globalThis.process`).

3. **API & Source Refactoring**
   - Replace `node:*` built-ins (`node:fs`, `node:crypto`, `node:http`, `node:buffer`, `node:path`, etc.) with HarmonyOS `@kit.*` / `@ohos.*` APIs (e.g., `@kit.CoreFileKit`, `@kit.CryptoArchitectureKit`, `@kit.NetworkKit`, `@kit.ArkTS` `util`/`buffer`).
   - Replace browser DOM globals (`window`, `document`, `localStorage`, `XMLHttpRequest`, etc.) in `arkts` targets with ArkUI / `@kit.ArkData` / `@ohos.net.http` equivalents (or keep in `arkweb` when targeting WebView).
   - Respect `apiLevel` gates (`@since` / `@deprecated` across API 12–26).

4. **Build & Re-Assess Verification**
   - If DevEco Studio / `devecocli` is available, build the HarmonyOS module (`devecocli build` / `hvigorw assembleHap`) to verify compilation.
   - Re-run `compat.assess` on the migrated directory and confirm `summary.apis.incompatible === 0` before concluding.

## Safety & Accuracy Rules
- Never invent HarmonyOS API support or OHPM package versions; cite tool output, SDK `.d.ts` declarations, or build results.
- Never execute untrusted target `package.json` lifecycle scripts during analysis; ArkCompat reads files statically and offline.
