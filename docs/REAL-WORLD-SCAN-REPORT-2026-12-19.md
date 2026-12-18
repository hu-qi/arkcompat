# 真实开源项目与高频库扫描实测报告 · 2026-12-19

> 关联问题：[Issue #164](https://github.com/hu-qi/arkcompat/issues/164) · 扫描目标：`HarmonyOS 7.0.0 / arkts / API 26` · 工具版本：`arkcompat 0.1.1`（含 `summarize` 命令）
>
> **诚实口径声明**：
> - 所有扫描均在本地离线完成（`git clone --depth 1`，**不安装依赖、不执行项目脚本**）。
> - 使用快照：`data/rules/harmonyos-6.0-api20-rules.json`（16 条静态边界规则，`releaseRange: >=6.0.0, minApiLevel: 20`）与 `data/knowledge/curated-provenance-snapshot.json`（6 条 `candidate` / 0 条 `reviewed`）。
> - 下表反映的是**静态边界命中与解析覆盖度**，**不代表**真实运行时兼容性或验收准确率（`incompatible` 命中的大多为测试/构建脚本或 Node 专用分支，需结合业务入口人工复核）。

## 1. 实测总览矩阵

| 项目 | Commit | 源文件 | 锁文件覆盖 | 直接依赖 | 锁文件节点 | 依赖边 | API 调用 | `incompatible` | `conditional` | `unknown` (`no-exact-rule`) | 候选库命中 | Limitations |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `arkcompat`（自身） | `8adadcdadb10` | 163 | `pnpm-lockfile-partial` | 11 | 233 | 364 | 4,680 | **1,013** | 14 | 3,653 | 1（`apps/mcp` `zod@4.6.7`） | 165 |
| `axios/axios` | `d0b4227ce75f` | 284 | `npm-lockfile-partial` | 41 | 699 | 1,272 | 10,651 | **314** | 4 | 10,333 | 0 | 53 |
| `colinhacks/zod` | `e3309646b916` | 525 | `pnpm-lockfile-partial` | 34 | 1,275 | 2,697 | 27,521 | **141** | 5 | 27,375 | 1（`zod3 -> npm:zod@3.24.3`） | 90+ |
| `expressjs/express` | `43fca52d28a4` | 142 | `declarations-only` | 44 | 0 | 0 | 187 | **12** | 0 | 175 | 0 | 150+ |
| `brix/crypto-js` | `ac34a5a58433` | 105 | `declarations-only` | 10 | 0 | 0 | 3 | **2** | 0 | 1 | 0 | 6 |
| `iamkun/dayjs` | `eafca5bdac74` | — | **超限失败** | — | — | — | — | — | — | — | — | `package-lock.json` **1,519,263 B > 1 MiB** |

另对仓库内置 HarmonyOS `.ets` 样例（`fixtures/developer/ets-source`）执行同参数评估：观测到 `5` 处 API 调用（全部 `unknown` / `no-exact-rule`），并显式暴露 `ets-arkui-dsl-not-analyzed`、`ets-source-syntax-partially-analyzed`、`ets-type-check-partially-analyzed` 限制项。

## 2. 各项目依赖图与风险详情

### `arkcompat`（pnpm workspace Monorepo）
- **依赖边解析**：`locked: 341` / `mismatch: 0` / `missing: 21` / `unsupported: 2`
- **高频风险模块 Top 5**：`node:fs/promises`（519）、`node:fs`（249）、`node:child_process`（140）、`globalThis`（115）、`node:http`（2）
- **主要限制**：`nested-manifest-not-analyzed`（66）、`dependency-edge-missing`（21）、`ets-arkui-dsl-not-analyzed`（15）
- **解读**：ArkCompat 本身是 Node CLI/测试工具仓，因此命中大量 `node:*` 属预期结果。

### `axios/axios`（npm 锁文件）
- **依赖边解析**：`locked: 1,247` / `mismatch: 0` / `missing: 25` / `unsupported: 0`
- **高频风险模块 Top 5**：`globalThis`（238）、`fs`（61）、`node:fs`（16）、`child_process`（2）、`node:child_process`（1）
- **主要限制**：`dependency-edge-missing`（25）、`computed-module-member-not-analyzed`（6）、`nested-manifest-not-analyzed`（6）、`lockfile-not-analyzed`（5）
- **解读**：成功解析 699 个锁文件节点与 1,272 条依赖边；风险命中主要集中于 Node 适配层与测试/构建脚本。

### `colinhacks/zod`（pnpm workspace Monorepo）
- **依赖边解析**：`locked: 2,622` / `mismatch: 1` / `missing: 73` / `unsupported: 1`
- **高频风险模块 Top 4**：`globalThis`（91）、`node:fs`（46）、`node:child_process`（5）、`node:fs/promises`（4）
- **别名识别亮点**：成功将别名依赖 `zod3`（`npm:zod@3.24.3`）解析为 `zod` 并匹配到知识库中的候选记录（仍因 `not-reviewed` 保持 `unknown`）。
- **主要限制**：`dependency-edge-missing`（73）、`nested-manifest-not-analyzed`（8）、`workspace-importer-not-analyzed`（8）、`symlink-skipped`（3）

### `expressjs/express`（无锁文件，CommonJS 为主）
- **依赖边解析**：仓库未提交锁文件（`declarations-only`）。
- **高频风险模块**：`globalThis`（12）
- **主要限制**：`mutable-module-binding-not-analyzed`（130）、`module-alias-dataflow-not-analyzed`（16）、`commonjs-export-mutation-not-analyzed`（2）
- **解读**：暴露出传统 CommonJS `var` 可变绑定在保守静态分析下的覆盖率瓶颈。

### `brix/crypto-js`（无锁文件，传统 JS）
- **高频风险模块**：`globalThis`（2）
- **主要限制**：`mutable-module-binding-not-analyzed`（2）
- **解读**：核心算法为纯 JS 实现，静态导入极少，因此仅命中少量全局对象访问；但运行时仍需针对目标 ArkTS 环境核对随机源与编码行为。

### `iamkun/dayjs`（发现真实边界缺陷）
- **错误输出**：`Cannot read package-lock.json: expected a regular non-symlink file within scan limits`
- **根因**：`dayjs/package-lock.json` 实际大小为 **1,519,263 字节（约 1.45 MiB）**，超过扫描器当前的单文件上限 `1 MiB`（`1,048,576` 字节）。
- **改进建议**：后续独立 PR 应评估为锁文件设置单独的有界上限（例如 8–16 MiB）或降级为 `declarations-only` + limitation，避免直接中止整仓扫描。

## 3. 实测暴露的核心改进方向

1. **锁文件单文件体积限制**（高优先级）：真实中大型项目 `package-lock.json` / `pnpm-lock.yaml` 常见超过 1 MiB（如 `dayjs` 为 1.45 MiB）。
2. **规则与知识库覆盖面**：`zod`（99.5%）、`axios`（97.0%）的高 `unknown` 占比源于当前仅含 16 条 Node/DOM 静态边界规则与 6 条候选映射；扩充方向见 [Issue #160](https://github.com/hu-qi/arkcompat/issues/160)。
3. **测试/脚本与生产源码分层**：全仓扫描会把测试、构建脚本与示例里的 `node:fs`/`child_process` 一并计入 `incompatible`，后续可增加 `--exclude` 或生产目录聚焦统计，进一步降低开发者误判成本。
4. **CommonJS 可变绑定分析**：`express` 等老牌 Node 库存在大量 `mutable-module-binding-not-analyzed`，需作为解析器增强候选项单独评估。

## 4. 复现命令

```sh
# 浅克隆目标仓库（不安装依赖、不执行脚本）
git clone --depth 1 https://github.com/axios/axios.git /tmp/axios

# 运行评估与可读摘要
node apps/cli/dist/index.js assess /tmp/axios \
  --runtime arkts --release 7.0.0 --api-level 26 \
  --rules data/rules/harmonyos-6.0-api20-rules.json \
  --knowledge data/knowledge/curated-provenance-snapshot.json \
  --as-of 2026-12-19T00:00:00Z \
  --format summary
```
