# `data/` Directory Index

All files in `data/` are deterministic, un-frozen, and reproducible offline or from public read-only registries (never executing untrusted package scripts).

## Layout

| Path | Role | Reproducible Generator |
| --- | --- | --- |
| `data/rules/harmonyos-api-rules.json` | Active API compatibility rules (**2,219** rules: all 68 Node built-ins for `arkts` + `arkweb`, 844 unambiguous Web/DOM globals, DevEco SDK API 21–26 `@since`/`@deprecated` gates, verified Axios rules) | `node scripts/extract-official-apis.mjs` |
| `data/knowledge/package-compatibility.json` | Package compatibility & replacement records (**772** total: **770** reviewed, **2** unreviewed candidates that remain `unknown` at query time; updated `2026-12-27T16:02:57Z` with extended API 26 edge-case & `tailwind-merge`/`highlight.js` device evidence + `@vueuse/core`/`vue-i18n` `missing-port` records) | Canonicalized via `node apps/cli/dist/index.js knowledge-export` |
| `data/catalog/harmonyos-sdk-apis.json` | Cumulative DevEco SDK API index (`5.0.0(12)`–`26.0.0`, 1,173 `.d.ts`/`.d.ets`, 47 OpenHarmony Kits + 56 HMS Kits, 949 modules, 5,200 `@deprecated` tags) | `node scripts/extract-official-apis.mjs` |
| `data/catalog/node-builtins-index.json` | All 68 Node.js built-in modules (`54` public + `14` internal) mapped to HarmonyOS Kits | `node scripts/extract-official-apis.mjs` |
| `data/catalog/web-dom-globals-index.json` | All 865 top-level browser globals parsed from TypeScript `lib.dom.d.ts` AST | `node scripts/extract-official-apis.mjs` |
| `data/catalog/ohpm-registry-index.json` | Full OHPM public registry index (5,311 packages) | `node scripts/discover-ohpm-registry.mjs` |
| `data/catalog/ohpm-npm-crossref.json` | Cross-reference of all 5,311 OHPM packages against npm & normalized repositories | `node scripts/build-ohpm-npm-crossref.mjs --verify-npm` |
| `data/catalog/npm-top3000-index.json` | Top 3,000 npm packages (by downloads) cross-referenced against all 5,311 OHPM packages (`reviewState: "candidate"`) | `node scripts/collect-npm-top3000.mjs` |

## Validation

Run `pnpm verify:data-snapshots` to validate all JSON files under `data/rules/` and `data/knowledge/` against their schemas and provenance rules. Run `node scripts/run-precision-benchmark.mjs` (after `pnpm build`) to regenerate the author-curated engineering Precision/Recall/FPR receipt at `docs/evidence/precision-fpr-benchmark-2026-12-27.json`.
