# Knowledge & Rules Data Provenance Register · ArkCompat (Stage 2 / B4)

**Updated:** 2026-12-13. Records public provenance, licensing, review status, expiry, revocation, and withdrawal policies for ArkCompat rule and knowledge datasets.

## 1. Active Rule Snapshot (`data/rules/harmonyos-6.0-api20-rules.json`)

| Snapshot ID | Schema | Scope | Public Sources | License / Attribution | Status |
|---|---|---|---|---|---|
| `harmonyos-6.0-api20-public-static-v1` | `0.2.0` | HarmonyOS `>=6.0.0` (`apiLevel >= 20`) static Node/Web API rules (`arkts`, `arkweb`) | Public Huawei HarmonyOS Developer documentation (`developer.huawei.com/consumer/en/doc/harmonyos-guides/...`) | Original ArkCompat static rule definitions (MIT); citations link public docs | Active deterministic static rules |

## 2. Candidate Knowledge Snapshot (`data/knowledge/curated-provenance-snapshot.json`)

The 2026-12-12 npm capture established the identity of `@iabtcf/core@1.5.6`. The port's manifest and `README.OpenSource` both identify `@iabtechlabtcf/core@1.5.21` as upstream. The 2026-12-13 snapshot scopes this candidate to the exact declared versions. See the [pinned evidence](evidence/iab-upstream-2026-12-13.json) and [API 20 build procedure](../spikes/harmony-runtime/iab/README.md). The earlier observations below preserve the original lookup history. All six npm records were rechecked for name, exact version and declared license on 2026-12-12. The [registry observations](evidence/registry-observations-2026-12-12.json) include a separate recheck of three OHPM versions with the [offline adapter](OHPM-RELEASE-EVIDENCE.md). For reproduction, save each public URL response with `curl -fsS`, compare SHA-256, and inspect npm name, version and license or run `ohpm-evidence` on the version table. Registry metadata may change over time. No expiry was extended.

On refresh, retrieve the exact npm version endpoint, compare these three fields to the candidate and review upstream license files separately before promotion. Withhold conflicting records. Run `pnpm build` and `pnpm verify:data-snapshots` after updating both digest pins. The offline gate requires one canonical npm URL per bundled record with an encoded package name and an exact version satisfying the source range. It cannot authenticate a registry response or prove functional equivalence.

All records below originated on **2026-11-12** and are held strictly in `review.state: "candidate"` (`reviewer: null`, `reviewedAt: null`). By default, `queryKnowledge` and `assessReport` **exclude** candidate records (`reason: "not-reviewed"`) until an independent reviewer signs off runtime/API equivalence and updates `review`.

| Record ID | Source Package (npm) | Target / Availability | License | Public Provenance | Review Gate |
|---|---|---|---|---|---|
| `npm.axios.to.ohos-axios.api20` | `axios` (`>=1.0.0 <2.0.0`, observed `1.21.1`) | `@ohos/axios` (`^2.2.15`, `ohpm-release`, `partial`) | `MIT` | OHPM OpenAPI (`2.2.15`), GitCode `CPF-ApplicationTPC/ohos_axios`, npm `1.21.1` | `candidate` ([typed cancelToken gap](../spikes/harmony-runtime/axios/README.md) observed, signal build passed, device and independent review pending) |
| `npm.crypto-js.to.ohos-crypto-js.api20` | `crypto-js` (`>=4.0.0 <5.0.0`, observed `4.2.0`) | `@ohos/crypto-js` (`^2.0.6`, `ohpm-release`, `partial`) | `MIT` | OHPM OpenAPI (`2.0.6`), GitCode `CPF-ApplicationTPC/ohos_crypto_js`, npm `4.2.0` | `candidate` (awaits independent review) |
| `npm.dayjs.pure-js.api20` | `dayjs` (`>=1.11.0 <2.0.0`, observed `1.11.23`) | `null` (`pure-js`, `partial`) | `MIT` | npm `1.11.23` (zero deps), OHPM `dayjs@1.11.13` | `candidate` (awaits ArkTS locale/plugin check) |
| `npm.iabtechlabtcf-core.to.gitcode-ohos-iabtcf.api20` | `@iabtechlabtcf/core` (`1.5.21`) | `@ohos/ohos_iabtcf` (`1.0.0`, `gitcode-port`, `partial`) | `Apache-2.0` | GitCode `5419aba`, npm exact archive, local HAR and consumer HAP builds | `candidate` ([decoder mismatch](../spikes/harmony-runtime/iab/README.md), review pending) |
| `npm.sharp.missing-port.api20` | `sharp` (`>=0.33.0 <1.0.0`, observed `0.35.5`) | `null` (`missing-port`, `none`) | `Apache-2.0` | npm `0.35.5` (native `libvips`/N-API deps), OHPM exact-name lookup inconclusive | `candidate` (awaits negative-search reviewer sign-off) |
| `npm.zod.unknown.api20` | `zod` (`>=3.0.0 <5.0.0`, observed `4.6.7`) | `null` (`unknown`, `unknown`) | `MIT` | npm `4.6.7` (zero deps), OHPM exact-name lookup inconclusive | `candidate` |

## 3. Explicitly Excluded / Local-Only Candidates

- **`lottie-web` -> `@ohos/lottie` Canvas candidate**: Kept strictly local outside git pending `L4` (API 20 runtime execution, signed Release/AOT device run, 100-cycle leak/stress verification, and complex animation matrix) and explicit owner approval under [DECISIONS](DECISIONS.md) (`D-06`) and [HARMONYOS-API20-RUNTIME](HARMONYOS-API20-RUNTIME.md).

## 4. Public Source Reproduction

The commands below make the observed registry/repository metadata reproducible.
Run them from the repository root. The `observedAtUtc` value identifies one
observation; hashes can change when public metadata changes even if the
package version does not. Record the timestamp, selected fields and response
SHA-256 together. A matching response proves only that the public metadata was
observed; it does not establish runtime compatibility, feature equivalence or
independent review.

```sh
observation_dir=$(mktemp -d /tmp/arkcompat-provenance.XXXXXX)
observed_at=$(date -u '+%Y-%m-%dT%H:%M:%SZ')

curl -fsSL 'https://registry.npmjs.org/axios/latest' \
  -o "$observation_dir/npm-axios.json"
curl -fsSL 'https://ohpm.openharmony.cn/ohpmweb/registry/oh-package/openapi/v1/detail/%40ohos%2Faxios' \
  -o "$observation_dir/ohpm-axios.json"
curl -fsSL 'https://raw.gitcode.com/CPF-ApplicationTPC/ohos_iabtcf/raw/5419aba/library/oh-package.json5' \
  -o "$observation_dir/gitcode-iabtcf-oh-package.json5"
curl -fsSL 'https://registry.npmjs.org/%40iabtcf%2Fcore/latest' \
  -o "$observation_dir/npm-iabtcf.json"

printf 'observedAtUtc=%s\n' "$observed_at"
shasum -a 256 "$observation_dir"/*

jq '{name,version,license,dependencies}' "$observation_dir/npm-axios.json"
jq '.body | {name,version,license,repository}' "$observation_dir/ohpm-axios.json"
rg -n '"(name|version|license|repository)"' \
  "$observation_dir/gitcode-iabtcf-oh-package.json5"
jq '{name,version,license,dependencies}' "$observation_dir/npm-iabtcf.json"
```

Observation on **2026-11-12T07:11:13Z**:

| Public response | Selected fields | SHA-256 |
|---|---|---|
| npm `axios/latest` | `axios`, `1.21.1`, `MIT`, four runtime dependencies | `1ebbf4c18593c31a87abcb4e74c79540f1ba88beee388d479e30f2bfba79d0a8` |
| OHPM `@ohos/axios` detail | `@ohos/axios`, `2.2.15`, `MIT`, repository `CPF-ApplicationTPC/ohos_axios.git` | `0d6bf15f54a02358d710210a68edd0573f87c9f379eb29b5cb3c76b672fa48a8` |
| GitCode `ohos_iabtcf` at `5419aba` | `@ohos/ohos_iabtcf`, `1.0.0`, `Apache-2.0`, no runtime dependencies | `7d910b870baa30bfa09374ead5715d202e6a704412ba2484a0d31c05b5732fb9` |
| npm `@iabtcf/core/latest` | `@iabtcf/core`, `1.5.6`, `Apache-2.0`, no runtime dependencies | `890069c1a422a4742d48290798f75142f733722da51c05ca31dcb7aedbe17784` |

The GitCode response is an immutable raw file at commit
`5419aba74b8d1769e88417607f8afd09ef6f8156`; verify that commit with
`git show 5419aba74b8d1769e88417607f8afd09ef6f8156:library/oh-package.json5` in a clone of `https://gitcode.com/CPF-ApplicationTPC/ohos_iabtcf.git`.
The [physical phone observations](../spikes/harmony-runtime/PHONE.md) extend the build checks with six signed runs on one API 26 phone. They cover exact inputs and individual cases. The candidates still await independent review.

The [2026-12-13 search and build controls](../spikes/harmony-runtime/missing-port/README.md) cover four OHPM repository lookups for these names, two TPC catalogues and two API 20 ESM builds. Sharp encountered a JSON import attribute parser error. Zod compiled. Both candidates yield unknown pending independent adjudication.

The earlier OHPM detail observations for `sharp` and `zod` returned `code: 200` with
`body: "success"` rather than package detail. This is negative-search evidence
only and cannot alone justify a `missing-port` classification. Each candidate
record therefore remains gated on independent feature/runtime review.

## 5. Lifecycle, Refresh, Expiry, Revocation & Withdrawal Policy (B7)

1. **No implicit promotion**: Only records with `review.state === "reviewed"`, non-empty reviewer identity, `retrievedAt <= reviewedAt <= generatedAt < validUntil`, and `asOf < validUntil` can emit recommendations.
2. **Deterministic canonical export**: `arkcompat knowledge-export <snapshot.json>` sorts keys and records by `id`, enforces the 2 MiB byte bound on canonical output, and retains expired/candidate records for auditability without renewing `validUntil`.
3. **Conflict abstention**: When two or more active reviewed records match `(package, version, target)` simultaneously, `queryKnowledge` rejects both with `ambiguous-match` and abstains rather than picking a winner.
4. **Expiry & refresh**: Every record carries an explicit UTC `validUntil` (default 180 days from retrieval). At `asOf >= validUntil`, the record is excluded with `expired`.
5. **Revocation / withdrawal**: To revoke a previously reviewed entry (e.g., upstream regression, security issue, or license dispute), either demote `review.state` back to `"candidate"` (`reviewer: null, reviewedAt: null`) or advance `validUntil` to the revocation timestamp in a new snapshot, re-export canonically, and publish updated SHA-256 checksums.

### Bundled OHPM release checks

For each `ohpm-release` candidate, the snapshot gate requires one OHPM
detail URL for the encoded target package and an exact observed version
inside the target range. Tests compare the package, version and declared
license with the [registry observations](evidence/registry-observations-2026-12-12.json).
When refreshing a release, retain the previous observation and link the new
capture in the test. The gate runs offline and checks metadata consistency.
A matching declaration alone cannot establish license approval, compatibility
across the range or eligibility for promotion. An OHPM lookup for a pure JS
package such as Day.js does not change its classification.

## 6. Active Snapshot & 2026-12-27 Registry Audit Addendum

The historical Stage 2 sections above remain intact for audit traceability. The currently bundled active datasets are:

| Path | Snapshot / Generated At | Counts | Evidence & Notes |
| --- | --- | --- | --- |
| `data/rules/harmonyos-api-rules.json` | `harmonyos-api-rules` | **2,219** static rules | All 68 Node built-ins (`arkts` + `arkweb`), 844 unambiguous DOM globals, SDK API 21–26 `@since`/`@deprecated` gates |
| `data/knowledge/package-compatibility.json` | `arkcompat-api20-api26-v3-2026-12-23` / `generatedAt: "2026-12-27T17:54:35Z"` | **802** total (**800** `reviewed`, **2** `candidate`) | Negative controls retained (`zod` stays `candidate: unknown`; `fuse.js@7.x` excluded from v6 port; `jotai@2.12.5` crashes `es2abc`) |

On **2026-12-27T04:39:09Z**, eight evidence-backed records were added using read-only registry metadata and static npm tarball inspection (zero script execution), pinned in [registry-purejs-audit-2026-12-27.json](evidence/registry-purejs-audit-2026-12-27.json):

- **`ohpm-release` (2)**: `date-fns` → `@wolfx/date-fns@^1.0.1` (`MIT`), `fuse.js` → `@isrc/fuse.js@^1.0.1` (`Apache-2.0`); `features.excluded` explicitly records `["unverified-edge-apis", "runtime-device-test"]`.
- **`pure-js` (4)**: `clsx` (`>=2.0.0 <3.0.0`, `MIT`), `mitt` (`>=3.0.0 <4.0.0`, `MIT`), `crc-32` (`>=1.2.0 <2.0.0`, `Apache-2.0`), `lodash.throttle` (`>=4.1.0 <5.0.0`, `MIT`) — verified 0 dependencies and 0 Node/DOM references in the fetched tarballs; `features.excluded` records `["runtime-device-test", "unverified-edge-apis"]`.
- **`missing-port` (2)**: `vue-router` (`MIT`) and `pinia` (`MIT`) — peer `vue` is already classified `missing-port`; `features.excluded` records `["requires-arkweb-or-cross-platform-bridge", "runtime-device-test"]`.

These eight additions carry automated static-audit / device-probe reviewer labels (`agent:arkcompat-phone-api26-probe` / `agent:arkcompat-runtime-audit`), not human third-party sign-off. Later on **2026-12-27T15:16:02Z**, six of the eight records (`clsx`, `mitt`, `crc-32`, `lodash.throttle`, `date-fns`↔`@wolfx/date-fns`, `fuse.js`↔`@isrc/fuse.js`) were executed on a physical HarmonyOS API 26 phone (`EMA-AL00U`, `OpenHarmony-7.0.0.130`, HAP min/target API 20) in [phone-api26-8pkg-2026-12-27.json](evidence/phone-api26-8pkg-2026-12-27.json) with **18/18** outputs matching Node.js:

- `date-fns` tightened from `>=0.0.0` to **`>=4.0.0 <5.0.0`** (`@wolfx/date-fns@1.0.1` README: adapted based on `date-fns@4.1.0`; direct `.ets` import passed cleanly).
- `fuse.js` tightened from `>=0.0.0` to **`>=6.0.0 <7.0.0`** (`@isrc/fuse.js@1.0.1` `README.OpenSource`: `v6.6.2`; device score `0.2649` matched `fuse.js@6.6.2`, diverging from `7.5.0`'s `0.5146`; `src/entry.js` mutates `globalThis.process` and triggers hvigor `page_show` conflict warning).
- `mitt@3.0.1` passed via JS bridge (direct `.ets` generic call hit ArkTS `10605999`); `lodash.throttle@4.1.1` passed via JS bridge after renaming `index.js` to avoid hvigor `10311011`; `clsx@2.1.1` passed both direct `.ets` and JS bridge; `crc-32@1.2.2` passed via JS bridge.
- `vue-router` and `pinia` were **not** executed on device (peer `vue` is `missing-port`) and retain `"runtime-device-test"` in `features.excluded`.

Later on **2026-12-27T16:02:57Z**, an extended API 26 physical-device probe ([phone-api26-extended-2026-12-27.json](evidence/phone-api26-extended-2026-12-27.json)) passed **25/25** outputs matching Node.js (plus async `DONE=true`):

- Edge cases passed for all 6 previously verified packages, including **`lodash.throttle` async trailing timer (`1:1 -> 2:3` after 260ms) and `cancel()`** (removing `trailing-timer-untested`), `mitt` wildcard/`all.clear()`, `crc-32` Chinese UTF-8/empty/unsigned, `clsx` nested arrays, `date-fns`/`@wolfx/date-fns` leap year/invalid/cross-year/`startOfMonth`, and `fuse.js`/`@isrc/fuse.js` Chinese Unicode/exact threshold `0.0`/empty query.
- **`tailwind-merge@3.7.3`** (`>=3.0.0 <4.0.0`, `MIT`, `pure-js`, `partial`) passed direct `.ets` and JS bridge (`@ymhc/tailwind@1.0.1` is an ArkUI style modifier, **not** mapped as a substitute).
- **`highlight.js@11.13.0`** (`>=11.0.0 <12.0.0`, `BSD-3-Clause`, `pure-js`, `partial`) passed `lib/core.js` + `lib/languages/javascript.js` via JS bridge; DOM-coupled `highlightAll()`/`highlightElement()` and unregistered languages stay explicitly excluded (`@hxa-atpc/highlightjs@1.0.0` is an API 22+ WebView HTML wrapper, **not** mapped).
- **`@vueuse/core@15.1.0`** and **`vue-i18n@11.7.1`** were recorded as `missing-port` (peer `vue` is `missing-port`, 0 OHPM index/detail hits; not run on device and retain `"runtime-device-test"`).

On **2026-12-27T17:03:00Z**, a third API 26 physical-device probe ([phone-api26-6pkg-2026-12-28.json](evidence/phone-api26-6pkg-2026-12-28.json)) added **6** zero-dep `pure-js` records (`colord@2.14.1`, `destr@2.0.5`, `radix3@1.1.2`, `thenby@1.4.1`, `lz-string@1.5.0` excl. `cli-bin-requires-fs`, `lru-cache@11.6.8` browser entry excl. `node:diagnostics_channel`) with **11/11** outputs matching Node.js, while explicitly rejecting `tiny-invariant@1.3.3` due to unguarded module-level `process.env.NODE_ENV`.

On **2026-12-27T17:17:00Z**, a fourth API 26 physical-device probe ([phone-api26-7pkg-2026-12-28.json](evidence/phone-api26-7pkg-2026-12-28.json)) added **7** zero-dep `pure-js` records (`base-64@1.0.0`, `klona@2.0.6`, `lodash.debounce@4.0.8` incl. async timer, `redux@5.0.1` browser entry, `marked@18.4.4`, `acorn@8.19.2`, `path-browserify@1.0.1`). It empirically caught and **excluded** `@braintree/sanitize-url@7.1.2` (`ReferenceError: URL is not defined`) and `jwt-decode@4.0.0` (`atob is not defined`), and statically rejected `bcryptjs@3.0.3` (imports Node `crypto`).

On **2026-12-27T17:37:15Z**, a fifth API 26 physical-device probe ([phone-api26-iter5-2026-12-28.json](evidence/phone-api26-iter5-2026-12-28.json)) added **8** `pure-js` records (**10/10** outputs matching Node `v22.23.4`): `clsx@1.2.1` (`>=1.0.0 <2.0.0`), `marked@14.1.4` (`>=14.0.0 <15.0.0`), `redux@4.2.1` (`>=4.0.0 <5.0.0`, `dist/redux.js` UMD bundle excl. `default-entry-reads-process-env`), `acorn-walk@8.3.5`, `ms@2.1.3` (rename `index.js`), `bytes@3.1.2` (rename `index.js`), `class-variance-authority@0.7.1`, and `reselect@5.1.1` (`dist/reselect.browser.mjs` excl. `default-entry-reads-process-env`). It empirically caught and **excluded** `jotai@2.12.5`, whose `esm/vanilla/internals.mjs` uses `import.meta.env` and crashed ArkCompiler `es2abc` (`Error: Unimplemented code path`).

On **2026-12-27T17:54:35Z**, a sixth API 26 physical-device probe ([phone-api26-iter6-2026-12-28.json](evidence/phone-api26-iter6-2026-12-28.json)) added **9** `pure-js` records (**9/9** outputs matching Node `v22.23.4`): `marked@17.0.5` (`>=17.0.0 <18.0.0`), `tailwind-merge@1.12.0` (`>=1.0.0 <2.0.0`, `dist/tailwind-merge.mjs` excl. `default-entry-reads-process-env`), `class-variance-authority@0.4.0` (`>=0.4.0 <0.5.0`, Apache-2.0 `LICENSE` file in tarball), `crc-32@0.3.0` (`>=0.3.0 <1.0.0`), `js-yaml@4.1.0` (self-contained `dist/js-yaml.mjs` excl. `cli-bin-requires-fs`), `linkifyjs@4.3.2`, `rfc6902@5.1.1`, `fractional-indexing-jittered@1.0.0`, and `re2js@1.1.0` (noting `requires-global-textencoder-textdecoder`, passed on API 26 phone `EMA-AL00U`).

Engineering Precision/Recall/FPR sanity checks are recorded separately in [precision-fpr-benchmark-2026-12-27.json](evidence/precision-fpr-benchmark-2026-12-27.json) (`labelProvenance: "author-curated-engineering-benchmark"`).
