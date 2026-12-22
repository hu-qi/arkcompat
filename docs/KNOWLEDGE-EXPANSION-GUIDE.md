# OHPM / npm 样本采集与知识库扩充指南

> 更新日期：2026-12-19 · 关联问题：[Issue #160](https://github.com/hu-qi/arkcompat/issues/160)

## 1. 核心设计原则（生成原理）

ArkCompat 将**三方库替代关系知识库**划分为严格隔离的两层，避免将自动采集的“同名包存在性”误报为“已验证可替换”：

| 层级 | 文件位置 | 数据来源 | 评审状态 | 是否可作为 `recommended-substitute` |
| --- | --- | --- | --- | --- |
| **OHPM 全量注册表索引** | `data/catalog/ohpm-registry-index.json` | OHPM 公开页面列表与 `detail` 图谱（5,311 包 / 832 组织） | `candidate`（未核验） | **否**（覆盖 OHPM 全量发现与关键词/包名检索） |
| **npm↔OHPM 交叉样本索引** | `data/catalog/ohpm-npm-sample-index.json` | 自动化脚本采集 npm 与 OHPM 公开元信息（1,016 组） | `candidate`（未核验） | **否**（仅作发现、优先级排序与候选池） |
| **已审阅知识快照层（Knowledge Snapshot）** | `data/knowledge/curated-provenance-snapshot.json`（及后续增量快照） | 经人工比对 API 差异、版本范围与目标运行时验证的证据记录 | `candidate` / `reviewed` | 仅 `review.state: "reviewed"` 且在有效期内才允许推荐 |

- 引擎的判定逻辑始终遵循：**识别风险 → 检索候选 → 核验功能与版本差异 → 人工审阅激活**。
- 同名 OHPM 包**不存在**只记为 `no-same-name-ohpm-observed`，**不得**等同于 `missing-port`（可能存在不同包名或官方 Kit 替代能力）。

## 2. 自动化批量采集与离线检索

图谱发现脚本：[`scripts/discover-ohpm-registry.mjs`](../scripts/discover-ohpm-registry.mjs)  
交叉样本脚本：[`scripts/collect-ohpm-catalog.mjs`](../scripts/collect-ohpm-catalog.mjs)  
种子清单：[`data/catalog/seed-packages.json`](../fixtures/developer/legacy-data/seed-packages.json)

### 离线检索项目依赖或单个包

```sh
# 查询整个工程声明的依赖（含 `--transitive` 传递依赖）同时比对交叉索引与全量 5,311 OHPM 注册表（不安装、不联网）
node apps/cli/dist/index.js catalog <project> \
  --catalog data/catalog/ohpm-npm-sample-index.json \
  --ohpm-registry data/catalog/ohpm-registry-index.json \
  --transitive

# 单独查询全部 5,311 个 OHPM 包索引（支持精确匹配、@ohos/* 推算与关键词过滤）
node apps/cli/dist/index.js catalog @pura/harmony-utils \
  --ohpm-registry data/catalog/ohpm-registry-index.json

# 查询单个 npm 包（交叉样本索引）
node apps/cli/dist/index.js catalog pako \
  --catalog data/catalog/ohpm-npm-sample-index.json
```

### 采集方式

```sh
# 1. 从公开 npm / OHPM 注册中心批量采集（并发与超时有界，不安装依赖，不执行脚本）
node scripts/collect-ohpm-catalog.mjs \
  --input data/catalog/seed-packages.json \
  --output data/catalog/ohpm-npm-sample-index.json \
  --concurrency 6 \
  --timeout-ms 8000

# 2. 离线回放/单元测试模式（CI 零网络依赖）
node scripts/collect-ohpm-catalog.mjs \
  --input <seed.json> \
  --output <out.json> \
  --offline-dir <fixtures-dir> \
  --observed-at 2026-12-19T00:00:00Z
```

### 安全与确定性约束

- 所有包名均按 npm/OHPM 合法命名正则校验，拒绝路径穿越与非法字符。
- 单响应体积上限 2 MiB，请求带超时与并发限制（1–12）。
- 对 OHPM 不存在包返回 `{ "code": 200, "body": "success" }` 的特殊响应做了严格结构判断（必须满足 `body` 为对象且 `body.name` 与请求一致）。
- 输出按 `npm.name` 字典序固定排序，统计分类按类别名排序。

## 3. 从样本索引晋升为知识快照的流程

1. **筛选高频候选**：从 `ohpm-npm-sample-index.json` 优先筛选 `classification === "ohpm-release-candidate"` 且被真实项目高频依赖的库。
2. **核查差异与证据**：对比 npm 源码导出的常用 API 与目标 OHPM 包（或 HarmonyOS 系统 Kit）的版本范围、功能覆盖列表（`included` / `excluded`）、许可证与上游仓库地址。
3. **补充运行/构建验证**：在目标 API Level（如 HarmonyOS 6.0 / API 20 与 7.0 / API 26）完成最小调用验证并保留复现脚本与日志。
4. **写入知识快照并校验**：按 `packages/contracts/knowledge.schema.json` 写入记录，通过以下门禁校验：

```sh
node apps/cli/dist/index.js knowledge-export data/knowledge/<your-snapshot>.json
pnpm verify:data-snapshots
```

5. **独立审阅**：只有完成独立评审与证据核验的条目才可将 `review.state` 从 `"candidate"` 变更为 `"reviewed"`。

## 4. 扩充种子清单

编辑 `data/catalog/seed-packages.json`，按如下格式新增条目后重跑采集脚本即可：

```json
{
  "npm": "example-pkg",
  "category": "utility",
  "ohpmCandidates": ["@ohos/example-pkg"]
}
```
