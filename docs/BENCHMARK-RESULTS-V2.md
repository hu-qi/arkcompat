# ArkCompat 开发评测 v2（首轮复评整改）

2026-12-22 · 关联 Issue：#30 / #31（社区任务 #28 / #29）· 知识库：`arkcompat-developer-reviewed-v2-2026-12-22`（SHA-256 `e4c418ca705901d13ab2d17fbd9550e4623f43ae8d57ce72a39d8a0310f12795`）· 目标：`HarmonyOS 6.0.0 / ArkTS / API 20`

> **诚实口径声明**：
> - 原始冻结的 v1 候选基线（[BENCHMARK-RESULTS.md](BENCHMARK-RESULTS.md)、[benchmark-v1-2026-12-15](evidence/benchmark-v1-2026-12-15/summary.json) 与 `data/knowledge/curated-provenance-snapshot.json`）**未做任何修改**。
> - 本版 v2 快照（`data/knowledge-reviewed/developer-reviewed-v2-snapshot.json`）为**开发者自审（`developer self-review, not external sign-off`）**，仅基于仓库已有可复验的离线构建、手机向量探针与 2026-12-22 线上注册表核实，**不代表**华为外部审阅签字或独立盲测验收。
> - 本结果属于原 42 项开发集复测，**不得**与未参与调试的真实工程复评结果混计。

## v1 → v2 对比

| 指标 | v1（候选快照，0/6 reviewed） | v2（开发者自审，4/6 reviewed） | 总数（正/负） | v2 TP | v2 FP | v2 FN | v2 TN | v2 弃权（正/负） | v2 覆盖率 |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| 依赖图 Micro-F1 | 16/16 = 100% | **16/16 = 100%** | 16（8/8） | 8 | 0 | 0 | 8 | 0（0/0） | 100% |
| 替代推荐精确率 | 0/0（未定义，0% 覆盖） | **2/2 = 100%** | 6（3/3） | 2 | 0 | 1 | 2 | 2（1/1） | 66.7% |
| 不兼容 API 召回率 | 12/12 = 100% | **12/12 = 100%** | 15（12/3） | 12 | 0 | 0 | 3 | 0（0/0） | 100% |
| 缺失移植召回率 | 0/1 = 0%（0% 覆盖） | **1/1 = 100%** | 5（1/4） | 1 | 0 | 0 | 3 | 1（0/1） | 80.0% |

## 6 条知识记录处置明细

| 记录 ID | v2 状态 | 分类 | 依据与未覆盖边界 |
| --- | --- | --- | --- |
| `npm.axios.to.ohos-axios.api20` | `reviewed`（自审） | `ohpm-release` (`partial`) | [axios-api20-build](evidence/axios-api20-build-2026-12-13.json) 11/11 离线事件一致；**已排除** `legacy-cancel-token-api`（类型错误 `10505001`）、`node-http-agent-sockets`、`browser-xhr-document-cookies` |
| `npm.crypto-js.to.ohos-crypto-js.api20` | `reviewed`（自审） | `ohpm-release` (`partial`) | [phone-api26](evidence/phone-api26-2026-12-13.json) 20/20 固定向量一致；排除 `node-crypto-randombytes-fallback` |
| `npm.dayjs.pure-js.api20` | `reviewed`（自审） | `pure-js` (`partial`) | [dayjs-api20-build](evidence/dayjs-api20-build-2026-12-13.json) 9/9 核心输出与 Node 一致；排除 `node-dynamic-locale-filesystem-require` |
| `npm.sharp.missing-port.api20` | `reviewed`（自审） | `missing-port` (`none`) | [sharp-verification-2026-12-22](evidence/sharp-verification-2026-12-22.json) + [missing-port-api20](evidence/missing-port-api20-2026-12-13.json)：OHPM 同名与 `@ohos/sharp` 均不存在；近似名 `@hxa-atpc/pixplicity_sharp`（Android `Pixplicity/sharp` SVG 库）与 `@hxa-atpc/sharpview`（Android `SharpView` 气泡 UI）均非 npm `lovell/sharp`；`tpc_c_cplusplus/thirdparty/libvips` 仅 C/C++ 交叉编译配方而非 ArkTS 包 |
| `npm.iabtechlabtcf-core.to.gitcode-ohos-iabtcf.api20` | 保留 `candidate` | 弃权（`unknown`） | [iab-codec](evidence/iab-codec-2026-12-13.json) 中 `unknown-segment` 存在 `TypeError` vs `DecodingError` 差异，且 OHPM 另存在源自 `iabtcf-java` 的 `@hxa-atpc/iabtcf@1.0.2`，未完成直接对照验证前不予放行 |
| `npm.zod.unknown.api20` | 保留 `candidate` | 弃权（`unknown`） | 仅最小长度 JS 桥接探针通过；OHPM 的 `arkts-validator` 非 `zod` 移植，不得从检索为空推断缺失 |

## 为何 v1 中 5 个缺失样本全部返回未知

在 `packages/core/src/assessment.ts`（第 229 行）及 `packages/evaluation/src/index.ts` 中，引擎严格拒绝未审阅（`review.state !== "reviewed"`）的候选记录，以避免把未经核实的猜测或“OHPM 同名检索为空”直接当成已确认缺失。v1 快照 6/6 记录均为 `candidate`，因此 `predict-missing-ports`（5/5）与 `predict-replacements`（6/6）必然全部返回 `unknown`。在完成对 `sharp` 等样本的独立多维核实后，v2 快照仅放行证据充分的 4 条记录（并保留 `iab`、`zod` 为候选未知），使缺失识别召回率达到 1/1、替代推荐精确率达到 2/2 且 0 误报。

## 复现命令

```sh
pnpm build
out=$(mktemp -d)
node scripts/benchmark-developer-v2.mjs "$out/result"
git diff --no-index -- docs/evidence/benchmark-v2-2026-12-22 "$out/result"
```
