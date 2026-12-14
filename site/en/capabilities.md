---
title: Capabilities and limits
---

# Capabilities and limits

This page states what is supported and what is deliberately not. Both halves matter equally: treating an unknown as known is worse than not analysing at all.

## Supported inputs

| Category | Scope |
| --- | --- |
| npm lockfiles | `package-lock.json` / `npm-shrinkwrap.json` v2 and v3 |
| pnpm lockfiles | pnpm v9 root importer / snapshot |
| Yarn lockfiles | Yarn Classic v1, Yarn Berry v8 |
| Workspaces | Partial npm, pnpm and Yarn workspace projections, including `*` / `**` and bounded character-class discovery |
| Manifests | Root `package.json` dependencies / devDependencies / optionalDependencies / peerDependencies |
| Source | JS / JSX / TS / TSX / MJS / MTS / CJS / CTS / `.ets` |
| OHPM | Declaration parsing for `oh-package.json5` and related lockfiles |

Declaration ranges are not installed versions. Standard semver declarations are compared against recorded versions and any disagreement is surfaced as `mismatch`; the tool never promotes a declaration into an installed-version claim.

## How far source analysis goes

- The TypeScript compiler API extracts import / export, dynamic imports, unshadowed `require`, import-equals and type references.
- Call sites and constructors that resolve to imported symbols enter the inventory, with relative paths and one-based line/column positions.
- A non-literal dynamic import yields a `null` module specifier rather than a guess.
- Source text and comments never appear in reports.
- `.ets` receives a partial ArkUI-aware inventory: same-length `struct` normalization, a conservative imported-name fallback, and explicit parsing limits for ArkUI constructs.

## Deliberately out of scope

- No dependency installation, no source execution, no project scripts or lifecycle hooks.
- No general dataflow or returned-value analysis, no dynamic bindings, no global API modelling.
- No cross-workspace install/link resolution, no tags or non-semver selectors, no extglobs or whole-pattern negation.
- No nested OHPM manifests, no SDK-version inference, no device-behaviour claims.
- No compatibility rules are loaded by default, so default findings are `unknown` rather than "passing".
- No substitute recommendation based on a package name or the mere presence of a same-named OHPM package.

## Resource limits

| Limit | Threshold |
| --- | --- |
| Single file read | 1 MiB |
| Total input | 32 MiB |
| Visited entries | 10,000 |
| Directory depth | 64 levels |
| Lockfile records | 10,000 per table, 20,000 effective edges |

Exceeding a limit aborts the run instead of presenting partial results as complete. Hidden directories and `node_modules` / `dist` / `build` / `coverage` / `vendor` are skipped, and `.gitignore` is **not** applied — that limitation is recorded in the report.

## Security boundaries

- Local files are read-only; URL-shaped declarations and imports are redacted, and file/link specifiers are replaced with a local-reference marker.
- Reports contain dependency names, module specifiers and relative filenames — review before sharing.
- Scan a stable checkout; concurrent directory replacement is outside this local isolation model.

The complete list of limits lives in the repository: [scanner scope](https://github.com/hu-qi/arkcompat/blob/main/docs/SCANNER-SLICE.md), [source API inventory](https://github.com/hu-qi/arkcompat/blob/main/docs/SOURCE-API-INVENTORY.md) and [scanner security](https://github.com/hu-qi/arkcompat/blob/main/docs/SCANNER-SECURITY.md).
