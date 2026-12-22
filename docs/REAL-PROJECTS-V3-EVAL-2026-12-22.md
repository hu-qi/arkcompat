# Real-World OSS Evaluation Report (v3 Rules & 5,311 OHPM Registry)

> Date: 2026-12-22 · Target: `HarmonyOS 7.0.0 / arkts / API 26`
>
> All evaluated projects were shallow-cloned (`git clone --depth 1`) and scanned strictly offline with **no package installs and no script execution**.

## 1. Configuration

- Rules snapshot: [`harmonyos-api-rules.json`](../data/rules/harmonyos-api-rules.json) (**1,268** rules: all 68 Node built-ins for `arkts` + `arkweb`, 835 unambiguous Web/DOM globals + Node host globals, DevEco SDK API 21–26 `@since`/`@deprecated` gates, and verified Axios rules)
- Knowledge snapshot: [`package-compatibility.json`](../data/knowledge/package-compatibility.json) (18 records, `--cumulative-api-level` enabled)
- OHPM registry catalog: [`ohpm-registry-index.json`](../data/catalog/ohpm-registry-index.json) (5,311 packages, unreviewed candidate hints only)

## 2. Results & v2 → v3 comparison

| Project (Commit) | Reviewed deps (ohpm / pure-js / unknown) | Unreviewed OHPM hits | Gap leads (runtime / tooling) | API calls: v2 → v3 (`incompatible` / `conditional` / `unknown`) | Reports |
| --- | --- | ---: | --- | --- | --- |
| `ctimmerm/axios-mock-adapter` (`1b58f0f`) | 2 / 2 / 7 | 0 | 0 / 7 | excl. test: `0 / 0 / 25` → `0 / 0 / 25` (incl. test flags `CancelToken.source`) | [MD](evidence/real-projects-v3-2026-12-22/axios-mock-adapter.md) · [full MD](evidence/real-projects-v3-2026-12-22/axios-mock-adapter-full.md) · [JSON](evidence/real-projects-v3-2026-12-22/axios-mock-adapter.json) |
| `softonic/axios-retry` (`a748627`) | 2 / 0 / 17 | 0 | 1 / 16 | `0 / 0 / 226` → **`2 / 0 / 224`** (`http.Agent` in `spec/index.spec.ts:245,266`) | [MD](evidence/real-projects-v3-2026-12-22/axios-retry.md) · [JSON](evidence/real-projects-v3-2026-12-22/axios-retry.json) |
| `louislam/uptime-kuma` (`40e3957`) | 0 / 1 / 160 | **12** (11 runtime + 1 dev) | **76** / 72 | `358 / 10 / 2,302` → **`480 / 10 / 2,183`** (**+122 incompatible, +34%**) | [MD](evidence/real-projects-v3-2026-12-22/uptime-kuma.md) · [JSON](evidence/real-projects-v3-2026-12-22/uptime-kuma.json) |
| `axios/axios` (`c044b62`) | 0 / 0 / 41 | 1 | **3** (`follow-redirects`, `form-data`, `https-proxy-agent`) / 37 | new baseline: **`90 / 4 / 586`** (680 total) | [MD](evidence/real-projects-v3-2026-12-22/axios.md) · [JSON](evidence/real-projects-v3-2026-12-22/axios.json) |

## 3. Key findings

- **`louislam/uptime-kuma`**: v3 rules immediately caught `+122` previously unknown incompatible Node/DOM API usages (`node:path`, `bare-path`, `bare-https`, `bare-crypto`, `node:process`, `node:vm`, `node:util`, `node:os`, `node:url`, `location`, `bare-os`, `bare-http`). OHPM lookup surfaced 11 runtime candidates (`@ohos/axios`, `@ohos/protobufjs`, `@ohos/mqtt`, `validator`, `@ohos/tar`, `compare-versions`, `iconv-lite`, `@ohos/net-snmp`, `limiter`, `nanoid`, `is-url`) while keeping `axios@0.34.0` strictly out of `recommended-substitute` due to major-version mismatch.
- **`axios/axios`**: identified 90 incompatible API calls across `path` (18), `Buffer` (14), `stream` (11), `node:assert/strict` (9), `process` (8), `fs` (7), `zlib` (4), `util` (3), `url` (2), `http` (2), `btoa` (2), `node:perf_hooks` (2), `node:fs` (1), and `events` (1), and isolated the 3 runtime dependencies without OHPM registry matches (`follow-redirects`, `form-data`, `https-proxy-agent`).
- **OHPM Tier-2 evidence**: see [`ohpm-tier2-static-2026-12-22.json`](evidence/ohpm-tier2-static-2026-12-22.json), [`ohpm-tier2-api26-build-2026-12-22.json`](evidence/ohpm-tier2-api26-build-2026-12-22.json), and [`ohpm-5311-dep-closure-2026-12-22.json`](evidence/ohpm-5311-dep-closure-2026-12-22.json). Note that the USB device `88Z9K26526047078` disconnected during the 36-package batch, so Tier-3 runtime vector execution for those 36 packages awaits reconnection and is not claimed as passed.

- **#33 真实工程迁移编译闭环**：对 `ctimmerm/axios-mock-adapter`（`1b58f0f`）按报告执行真实迁移（`axios` → `ohpm:@ohos/axios@2.2.15`，`fast-deep-equal`/`is-buffer` 转本地 pure-JS，`CancelToken.source()` → `AbortController` + `signal`），API 26 `devecocli build` **BUILD SUCCESSFUL in 2 s 330 ms**（HAP SHA-256 `625a83050ee11c624b86170957844155c8939790c14d37f621c9c3e3feee39a9`），迁移后复扫 `incompatible` 由 **14** 降至 **0**，详见 [real-migration-axios-mock-adapter-2026-12-22.json](evidence/real-migration-axios-mock-adapter-2026-12-22.json)。

## 4. Reproduce

```bash
node apps/cli/dist/index.js assess <project> \
  --runtime arkts --release 7.0.0 --api-level 26 \
  --rules data/rules/harmonyos-api-rules.json \
  --knowledge data/knowledge/package-compatibility.json \
  --as-of 2026-12-22T23:59:59Z \
  --cumulative-api-level \
  --ohpm-registry data/catalog/ohpm-registry-index.json \
  --exclude test --exclude tests \
  --format markdown
```
