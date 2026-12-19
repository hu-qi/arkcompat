# HarmonyOS API 版本选型与迁移指导

> 更新日期：2026-12-19 · 关联问题：[Issue #162](https://github.com/hu-qi/arkcompat/issues/162)
>
> 本文基于仓库现有目标矩阵与规则引擎机制整理，**不替代**华为开发者联盟官方 SDK 文档、AppGallery Connect 上架审核规则或真机验证结论。

## 1. 为什么不能只盯着 API 20

仓库当前将 HarmonyOS **6.0.0 / API 20** 作为**最低工程基线**（历史快照：`data/rules/harmonyos-6.0-api20-rules.json`），但在实际迁移与应用上架规划中需要注意：

- **上架审核风险**：AppGallery（华为应用市场）会随系统演进推进目标 API 版本（`targetSdkVersion`）要求。仅面向较旧 API 版本进行评估和构建，可能导致新上架或更新版本在审核环节受阻或错过安全/系统特性要求。
- **规划与基线分离**：历史 API 20 快照用于保留基线证据与回归稳定性（其 SHA-256 固定在 `data/snapshot-integrity.json` 中），**不应**直接改写覆盖；新增 API 版本（如 **HarmonyOS 7.0.0 / API 26**）应通过版本区间规则或独立快照演进。

| 目标配置 | 系统版本 / API Level | 运行时 | 当前仓库验证状态（见 [目标矩阵](TARGET-MATRIX.md)） | 适用场景 |
| --- | --- | --- | --- | --- |
| `hos-6.0-api20-arkts-phone` | `6.0.0` / API `20` | `arkts` | 部分观测（模拟器冒烟；真机/签名发布包待验证） | 存量最低兼容基线核对 |
| `hos-6.0-api20-arkweb-phone` | `6.0.0` / API `20` | `arkweb` | 待验证（本地 Chromium 对照，非 ArkWeb 容器实测） | ArkWeb 混合容器评估 |
| `hos-7.0-api26-arkts-phone` | `7.0.0` / API `26` | `arkts` | 开发态生命周期冒烟已观测（API 26 模拟器；真机/签名发布包待验证） | **推荐优先评估的最新目标基线** |
| `hos-6.0-api20-rn` | `6.0.0+` / API `20+` | `react-native` | 延后候选 | 仅 Schema 接受参数，暂无运行时规则 |

## 2. 现有规则引擎如何支持多 API 版本

`packages/core/src/api-rules.ts` 的 v2 规则格式原生支持按版本范围匹配：

```json
{
  "profile": {
    "releaseRange": ">=6.0.0",
    "runtime": "arkts",
    "minApiLevel": 20,
    "maxApiLevel": 26
  }
}
```

匹配规则（已在 `tests/api-version-matrix.test.ts` 中回归验证）：

1. 未传入 `--api-level` → 返回 `unknown`（`reason: "missing-api-level"`），**不会**默认猜测为 API 20 或 API 26。
2. `target.apiLevel < rule.profile.minApiLevel` → 不命中（`unknown` / `no-exact-rule`）。
3. `rule.profile.maxApiLevel` 存在且 `target.apiLevel > rule.profile.maxApiLevel` → 不命中。
4. `target.release` 不满足 `semver` 的 `releaseRange` → 不命中。
5. 同一源码在 `arkts` 与 `arkweb` 下按 `runtime` 严格隔离（例如 `globalThis.fetch` 在两个运行时下的严重级与建议不同）。

因此，现有随附规则快照 `harmonyos-6.0-api20-rules.json` 因声明 `releaseRange: ">=6.0.0"`、`minApiLevel: 20`，**在传入 `--release 7.0.0 --api-level 26` 时可直接生效**：

```sh
# 对比 API 20（最低基线）与 API 26（推荐评估目标）
node apps/cli/dist/index.js api-rules <project> \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules data/rules/harmonyos-6.0-api20-rules.json

node apps/cli/dist/index.js api-rules <project> \
  --runtime arkts --release 7.0.0 --api-level 26 \
  --rules data/rules/harmonyos-6.0-api20-rules.json
```

> **诚实边界说明**：上述命令复用的是现有 16 条公开静态边界规则（Node.js 内置模块与浏览器 DOM 全局对象）。**尚未**录入针对 API 20→API 26 之间新增/废弃 ArkTS 系统 Kit API 的增量规则；在获得官方 API Diff 清单与核查证据前，不得臆测或伪造具体 API 变更规则。

## 3. 从 API 20 演进到 API 22 / API 26 的关键官方变更点（2026-12-19 核查）

依据华为开发者联盟公开文档（见第 5 节参考入口），从 API 20 升级至最新 API 26（HarmonyOS 7）需重点关注：

1. **版本号格式全面切换为语义化版本（SemVer）**：自 API 26（HarmonyOS 7）起，开发套件版本号从 `6.0.0(20)` 格式切换为 `X.Y.Z`（如 `26.0.0`、`26.0.1`），`build-profile.json5` 示例：

```json
{
  "compileSdkVersion": "26.0.0",
  "targetSdkVersion": "26.0.0",
  "compatibleSdkVersion": "5.0.0(12)"
}
```

2. **API 22（HarmonyOS 6.0.2）版本声明规范化**：引入 `@Available` 注解机制与更严格的 C API 弱引用保护，帮助在跨版本兼容中显式声明可用版本边界。
3. **API 行为变更与版本隔离**：当 `targetSdkVersion` 提升到 `26.0.0` 后，部分系统 API 会启用新行为；官方建议在 DevEco Studio 中配合 **`Tools > API Change Assistant`** 扫描受影响接口。
4. **受限权限收紧示例**：例如默认浏览器备选列表场景须显式申请受限权限 `ohos.permission.DEFAULT_WEB_BROWSER` 并通过相应审核。
5. **废弃接口（`deprecated`）管理**：官方 API 文档以 `deprecated` 上标标注起始废弃版本，开发阶段应同步结合 Code Linter 与 API Change Assistant 排查并制定替换计划。

## 4. 从 API 20 迁往 API 26 的建议核查清单

1. **确认应用目标版本**：在迁移立项时结合华为开发者联盟最新官方公告与 AppGallery Connect 审核提示确认 `targetSdkVersion` 与 DevEco Studio 版本。
2. **双版本静态扫描**：分别以 API 20 与 API 26 运行 `assess`，记录 `incompatible` / `conditional` / `unknown` 分布差异。
3. **重点复核 `unknown` 项**：未命中规则不等于兼容；涉及状态管理、权限申请、系统能力（SysCap）及 ArkWeb 行为变更时，须对照目标版本官方文档逐项核验。
4. **规则快照演进规范**：新增 API 26 专用规则时，新建独立规则快照文件并附带官方文档 URL、文档修订标识、核查日期与 `data/snapshot-integrity.json` 摘要，禁止静默修改已发布快照。
5. **运行时与上架验证**：静态扫描通过后，仍须在目标 API 版本的 DevEco Studio 模拟器/真机上完成构建、签名、核心路径测试与上架前兼容性检查。

## 5. 官方参考入口

- [HarmonyOS 开发者文档中心](https://developer.huawei.com/consumer/cn/doc/)
- [ArkTS 概览](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/arkts-overview)
- [HTTP 数据请求指导](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/http-request)
- [ArkWeb 组件概览](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/web-overview)
