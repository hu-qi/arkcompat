# HarmonyOS API 26 真机验证与多工程评估报告（2026-12-22）

> 关联 Issue：#33 · 目标环境：`HarmonyOS 7.0.0.130 / arkts / API 26` · 真机：`nova 16`（`EMA-AL10`）
>
> 本报告与原 42 项开发集（v1 / v2）分开统计。所有开源项目均通过 `git clone --depth 1` 离线扫描，**未安装或执行被测项目脚本**。

## 1. 真机实测与知识库扩充（v3：18 条记录）

使用 `devecocli 1.3.10` 在真机 `nova 16`（HarmonyOS `7.0.0.130`，API `26`）上完成签名构建、安装、启动与 UI 节点读回，完整记录见 [phone-api26-11pkg-2026-12-22.json](evidence/phone-api26-11pkg-2026-12-22.json)（HAP SHA-256 `d715a0e7b292c1b80f367194403a4e0c88f26771304ffb8745ea6e42c909f24d`）：

- **11 个包 / 18 项输出全部与预期一致**：
  - npm 精确源码（JS 互操作）：`fast-deep-equal@3.1.3`（4/4）、`is-buffer@2.0.5`（4/4，Node `Buffer` 实例仍不存在）
  - OHPM 白名单（JS 互操作）：`pako@2.1.0`、`lodash@4.17.21`（注：直接 `.ets` 导入因缺 ArkTS 类型报错 `10605008`，需通过 JS 桥接或类型声明接入）
  - OHPM 白名单（`.ets` 直连编译运行）：`dayjs@1.11.13`、`base64-js@1.5.1`、`bignumber.js@9.3.0`、`long@5.3.2`、`decimal.js@10.5.0`
  - OHPM 适配库（`.ets` 直连编译运行）：`@ohos/crypto-js@2.0.6`（`SHA256("arkcompat")` 前 16 位 `0d00e5202182d7b1` 与 Node 一致）、`@ohos/axios@2.2.15`（`isCancel(new Error("x")) === false`、`typeof axios.get === "function"`）
- **1 个包实测编译失败（未收入 `pure-js`）**：
  - `eventemitter3@5.0.1`（OHPM 白名单）在 `es2abc` 阶段报错 **`10311011`**：`File .../eventemitter3/index.js with the same name in module eventemitter3.`
- 对应扩展知识库：[arkcompat-api20-api26-v3.json](../data/knowledge-reviewed/arkcompat-api20-api26-v3.json)（18 条记录：保留 API 20 的 6 条记录，新增 API 26 真机核验与 `sharp` 缺失共 12 条记录）。

## 2. API 20+（含 API 26）支持现状

- **规则引擎**：`data/rules-reviewed/harmonyos-6.0-api20-rules-v2.json`（21 条规则，本次新增 CommonJS `arkts.axios-cjs-cancel-token`）声明 `releaseRange: ">=6.0.0"`、`minApiLevel: 20`，同时覆盖 API 20–26；仍未录入 API 20→26 系统 Kit 增量 Diff 规则。
- **知识库匹配**：`packages/knowledge/src/index.ts` 对 `apiLevel` 做精确匹配，避免未经验证就跨 API 级别外推。使用 v3 快照时，`--release 7.0.0 --api-level 26` 可直接命中 12 条 API 26 核验记录。

## 3. 3 个代表性真实开源工程评估（JSON + Markdown）

| 项目（Commit） | 运行时依赖（deps / peer / optional） | 开发工具（`devDependencies`） | API 调用（`incompatible` / `conditional` / `unknown`） | 报告 |
| --- | --- | --- | --- | --- |
| `ctimmerm/axios-mock-adapter`（`1b58f0f8`） | **3/3 全部已识别，0 unknown**（`axios@1.7.4` → `@ohos/axios`，`fast-deep-equal@3.1.3`、`is-buffer@2.0.5` → `pure-js`） | 8（1 命中 `@ohos/axios`，7 工具链） | 排除 test：`0 / 0 / 25`；含 test：新增命中 `test/cancelation.spec.js:17,37`（`*.CancelToken.source` → `incompatible`） | [MD](evidence/real-projects-api26-2026-12-22/axios-mock-adapter.md) · [含test MD](evidence/real-projects-api26-2026-12-22/axios-mock-adapter-full.md) · [JSON](evidence/real-projects-api26-2026-12-22/axios-mock-adapter.json) |
| `softonic/axios-retry`（`a748627f`） | 2（`axios` → `@ohos/axios`，`is-retry-allowed` `unknown`） | 17（1 命中 `@ohos/axios`，16 工具链） | `0 / 0 / 226` | [MD](evidence/real-projects-api26-2026-12-22/axios-retry.md) · [JSON](evidence/real-projects-api26-2026-12-22/axios-retry.json) |
| `louislam/uptime-kuma`（`40e3957c`，88 运行时依赖全栈应用） | 88（`dayjs@1.11.23` → `pure-js`；**`axios@0.34.0` 因主版本不匹配被正确拒绝推荐**；`zod@4.6.7` 保持 `unknown`） | 73（全部工具链） | `358 / 10 / 2,302`（共 2,670） | [MD](evidence/real-projects-api26-2026-12-22/uptime-kuma.md) · [JSON](evidence/real-projects-api26-2026-12-22/uptime-kuma.json) |

## 4. 可读性改进

`formatAssessmentReport(..., "markdown")`（`packages/core/src/reports.ts`）现在在报告顶部输出 `## Summary` 汇总表，**将运行时依赖（`dependencies` / `peerDependencies` / `optionalDependencies`）与开发工具依赖（`devDependencies`）分开统计**，避免把测试/打包工具混入迁移未知数。

## 5. 复现命令

```sh
pnpm build
node apps/cli/dist/index.js assess <project> \
  --runtime arkts --release 7.0.0 --api-level 26 \
  --rules data/rules-reviewed/harmonyos-6.0-api20-rules-v2.json \
  --knowledge data/knowledge-reviewed/arkcompat-api20-api26-v3.json \
  --as-of 2026-12-22T12:40:00Z --exclude test --exclude tests --format markdown
```
