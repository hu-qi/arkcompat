# Data Pipeline & Reproducible Sources

This document describes where ArkCompat's API rules, OHPM catalog, and verified knowledge records come from, how every artifact is reproduced offline, and how updates are handled across HarmonyOS API versions.

## 1. Official HarmonyOS API version model

Per the official Huawei API reference filter (`https://developer.huawei.com/consumer/cn/doc/doccenter-references/api/development-intro-api`), the version dropdown exposes 15 specific releases (cumulative model — selecting a version keeps APIs with version `<=` the selected release active and greys out newer ones):

- `5.0.0(12)`, `5.0.1(13)`, `5.0.2(14)`, `5.0.3(15)`, `5.0.4(16)`, `5.0.5(17)`
- `5.1.0(18)`, `5.1.1(19)`
- `6.0.0(20)`, `6.0.1(21)`, `6.0.2(22)`, `6.1.0(23)`, `6.1.1(24)`
- `26.0.0`, `26.0.1`

Note that **API 25 does not exist** in the official dropdown; versions jump from `6.1.1(24)` straight to `26.0.0`.

Because the SDK is cumulative, a single extraction pass over the local DevEco SDK (`26.0.0.105`) captures `@since`, `@deprecated since`, `@useinstead`, `@permission`, and `@syscap` tags across historical and current releases (`3` through `26.0.0`). Only the `26.0.0 -> 26.0.1` delta requires upgrading the local SDK when available.

## 2. Reproducible extraction pipeline

### Phase 1 — Official APIs & v3 rules

Command:

```bash
node scripts/extract-official-apis.mjs [--sdk-root <path-to-deveco-sdk-default>]
```

Zero network access; never executes package scripts. Inputs and outputs:

| Source | Output | Contents |
| --- | --- | --- |
| `node:module` `builtinModules` (Node v22.23.4) | `data/catalog/node-builtins-index.json` | 68 built-ins (54 public + 14 internal), HarmonyOS Kit mapping & replacement actions |
| `node_modules/typescript/lib/lib.dom.d.ts` (TS AST) | `data/catalog/web-dom-globals-index.json` | 865 top-level browser globals categorized by capability |
| DevEco SDK `26.0.0.105` (`.d.ts`/`.d.ets` in `api/`, `arkts/`, `kits/`, `component/`) | `data/catalog/harmonyos-sdk-apis.json` | 1,173 declaration files, 47 OpenHarmony Kits + 56 HMS Kits, 949 modules, 216 permissions, 365 SystemCapabilities, 5,200 `@deprecated since` entries |
| Combined deterministic generator | `data/rules/harmonyos-api-rules.json` | 1,268 Ajv-valid `schemaVersion: "0.2.0"` rules covering all Node built-ins (`arkts` + `arkweb`), 835 unambiguous Web/DOM globals, SDK API 21–26 `@since`/`@deprecated` gates, and verified Axios rules |

### Phase 2 — Engine lookup modes

- **API rules (`evaluateApiRules`)**: `schemaVersion: "0.2.0"` rules natively match `minApiLevel` / `maxApiLevel` ranges and `releaseRange >= 6.0.0`.
- **Knowledge store (`queryKnowledge` / `loadKnowledgeStore`)**: keeps exact `apiLevel` matching as the default. Opting in with `--cumulative-api-level` allows reviewed records with `record.profile.apiLevel <= target.apiLevel`, selecting the highest matching API level per query while still withholding equal-`apiLevel` ambiguities.
- **OHPM candidate enrichment (`--ohpm-registry` on `arkcompat assess`)**: attaches exact and `@ohos/*`-scoped unreviewed candidates for `unknown` dependencies and separates runtime vs `devDependencies` adaptation gap leads without promoting unreviewed entries to `recommended-substitute`.

### Phase 3 — OHPM registry tiered coverage (5,311 packages)

1. **Tier 1 (all 5,311 packages — metadata + npm cross-reference)**

   ```bash
   node scripts/build-ohpm-npm-crossref.mjs --verify-npm --max-npm 600
   ```

   Produces `data/catalog/ohpm-npm-crossref.json` covering all 5,311 discovered packages from `data/catalog/ohpm-registry-index.json`: license category, normalized repo key, candidate npm upstream name, Tier-2 probe eligibility, and optional bounded read-only npm existence + repo-match checks. `reviewedMappings` remains `0` in this catalog output.

2. **Tier 2 (safe static tarball/module inspection + batch compile probing)**

   ```bash
   node scripts/inspect-oh-modules.mjs <probe-project>/oh_modules --out docs/evidence/ohpm-tier2-static.json
   ```

   Inspects installed `oh_modules/` without executing scripts: type declarations (`.d.ts`/`.d.ets`), `index.js` collision risk, native `.so` binaries, Node built-in imports, and DOM global references. Combined with `ohpm install` + `hvigorw`/`devecocli build` against API 26 to capture real compiler diagnostics (`10605008`, `10311011`, `10505001`).

3. **Tier 3 (real-device API 26 equivalence probing)**

   Targets high-frequency npm-mirrored packages where deterministic input/output vectors can be compared directly between Node.js and a HarmonyOS API 26 device (`nova 16` / `EMA-AL10`). Only packages with verified build + device vector evidence plus npm/OHPM registry provenance are promoted to reviewed knowledge records (`data/knowledge/package-compatibility.json`).

## 3. Unified `data/` layout (no freeze gates)

| Path | Role |
| --- | --- |
| `data/rules/harmonyos-api-rules.json` | Active API rules (1,268 rules, API 20–26) |
| `data/knowledge/package-compatibility.json` | Active reviewed knowledge (18 records, API 20 + API 26 device-verified) |
| `data/catalog/harmonyos-sdk-apis.json` | Cumulative DevEco SDK API index (949 modules) |
| `data/catalog/ohpm-registry-index.json` | Full OHPM public registry index (5,311 packages) |
| `data/catalog/ohpm-npm-crossref.json` | Cross-reference of all 5,311 OHPM packages |
| `data/catalog/npm-top3000-index.json` | Top 3,000 npm packages cross-referenced with OHPM (`reviewState: "candidate"`) |

## 4. End-to-end scan command

```bash
node apps/cli/dist/index.js assess <project> \
  --runtime arkts \
  --release 7.0.0 \
  --api-level 26 \
  --rules data/rules/harmonyos-api-rules.json \
  --knowledge data/knowledge/package-compatibility.json \
  --as-of 2026-12-22T23:59:59Z \
  --cumulative-api-level \
  --ohpm-registry data/catalog/ohpm-registry-index.json \
  --format markdown
```

## 5. How to keep data up to date

1. Upgrade DevEco Studio / SDK and rerun `node scripts/extract-official-apis.mjs`.
2. Refresh `data/catalog/ohpm-registry-index.json` and `data/catalog/npm-top3000-index.json`, then rerun `node scripts/build-ohpm-npm-crossref.mjs --verify-npm`.
3. Run Tier-2 static inspection and Tier-3 device probes for newly prioritized packages; append dated evidence JSON under `docs/evidence/`.
4. Promote only evidenced packages into `data/knowledge/package-compatibility.json` and canonicalize via `knowledge-export`.
5. Run `pnpm check`, `pnpm verify:data-snapshots`, and `node scripts/validate-docs.mjs`.
