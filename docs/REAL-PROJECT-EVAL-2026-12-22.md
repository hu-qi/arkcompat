# 独立真实工程迁移评估报告（与 42 项开发集分开统计）

2026-12-22 · 关联 Issue：#33（《首轮评审反馈》专项）

> **后续更新（API 26 真机实测与多工程 Markdown 报告）**：见 [REAL-PROJECTS-API26-EVAL-2026-12-22.md](REAL-PROJECTS-API26-EVAL-2026-12-22.md)（已补充 `nova 16` API 26 真机验证、`fast-deep-equal`/`is-buffer` 覆盖使运行时 `unknown` 降为 `0`、修复 CommonJS `CancelToken` 规则并输出 Markdown 报告）。

> **统计隔离声明**：本报告全部数据来自**未参与规则与知识库调试**的真实开源仓库，**与原 42 项开发集（v1 / v2）完全分开统计**，不得合并计算。扫描在本地离线完成（`git clone --depth 1`，**未安装依赖、未执行项目脚本**）。

## 1. 被测工程与输入锁定

| 字段 | 取值 |
| --- | --- |
| 仓库 | `https://github.com/ctimmerm/axios-mock-adapter`（MIT，3,535 stars） |
| 固定 Commit SHA | `1b58f0f83bd404801db8813c9f2435df6e4fa8e8` |
| 锁文件 | `package-lock.json`（285,970 bytes） |
| 目标环境 | `HarmonyOS 6.0.0 / arkts / API 20` |
| 规则快照 | `data/rules-reviewed/harmonyos-6.0-api20-rules-v2.json` |
| 知识库快照 | `data/knowledge-reviewed/developer-reviewed-v2-snapshot.json`（`reviewer: "huqi"`） |
| 原始 CLI 报告 | [real-project-axios-mock-adapter-2026-12-22.json](evidence/real-project-axios-mock-adapter-2026-12-22.json) |
| 是否参与过规则/知识调试 | **否**（未出现在 `docs/REAL-WORLD-SCAN-REPORT-2026-12-19.md` 的 9 个项目及 42 项开发集中） |

## 2. 依赖推荐逐项核验（11 条声明 / 10 个唯一包）

### 2.1 推荐正确（2 条声明 / 1 个唯一包）

| section | 包名与锁定版本 | 工具推荐 | 核验结论与依据 |
| --- | --- | --- | --- |
| `peerDependencies` | `axios@1.7.4` | `ohpm:@ohos/axios (^2.2.15, partial)` | **推荐正确**。`1.7.4` 位于已核验范围 `>=1.0.0 <2.0.0` 内；报告显式排除 `legacy-cancel-token-api`、`node-http-agent-sockets`、`browser-xhr-document-cookies` |
| `devDependencies` | `axios@1.7.4` | `ohpm:@ohos/axios (^2.2.15, partial)` | **推荐正确**（同上） |

### 2.2 推荐错误（0 条）

无。工具未将纯 JS 依赖或构建工具误荐为不匹配的 OHPM 包，也未将未知包误标为 `missing-port`。

### 2.3 仍然未知（9 条）

| section | 包名与锁定版本 | 未决原因与缺失证据 |
| --- | --- | --- |
| `dependencies` | `fast-deep-equal@3.1.3` | 未在已审阅知识库中；OHPM 5,311 全量索引无命中。需 ArkTS 运行时单测确认纯 JS 可用性 |
| `dependencies` | `is-buffer@2.0.5` | 未在已审阅知识库中；OHPM 5,311 全量索引无命中。需确认无 Node `Buffer` 强依赖后再归类 `pure-js` |
| `devDependencies` | `chai@4.5.0`、`eslint@9.8.0`、`mocha@10.7.0`、`nyc@17.0.0`、`typescript@5.5.4`、`webpack@5.95.0`、`webpack-cli@5.1.4` | 均为构建/测试/Lint 工具链依赖，未纳入设备端运行时替换知识库，保留 `unknown` |

> **单独统计汇总**：有效推荐 `2` 条（正确 `2` / 错误 `0`），仍然未知 `9` 条（运行时依赖 `2` 条 + 开发工具依赖 `7` 条）。

## 3. API 扫描与真实工程迁移发现（共 74 处调用）

- **排除测试后（`--exclude test`）**：`src/` 中 25 处 API 调用均为 `unknown`（未命中 `fs`/`Buffer`/`globalThis` 禁用边界）。
- **含测试全仓扫描**：命中 **3 处真实 Node 专属调用（正确）**：
  - `test/basics.spec.js:899:20`：`fs.createReadStream` → `incompatible`（`arkts.fs-bare-builtin`）
  - `test/basics.spec.js:912:35`：`fs.readFileSync` → `incompatible`（`arkts.fs-bare-builtin`）
  - `test/basics.spec.js:922:20`：`globalThis.Buffer.from` → `incompatible`（`arkts.global-buffer`）
- **实测漏报（FN）**：
  - `test/cancelation.spec.js:1,5,17,37` 使用 CommonJS 成员别名写法：
    ```js
    const axios = require("axios");
    const CancelToken = axios.CancelToken;
    const source = CancelToken.source();
    ```
  - 当前静态分析器未追踪 `require` 后的属性别名变量 `CancelToken`，导致未在 `test/cancelation.spec.js:17,37` 触发 `arkts.axios-default-cancel-token`。
  - 结论：真实工程若迁移到 `@ohos/axios@^2.2.15`，**`test/cancelation.spec.js` 的 `CancelToken.source()` 必须按 [AXIOS-MIGRATION-REPORT.md](AXIOS-MIGRATION-REPORT.md) 改为 `AbortController`/`signal`**；该属性别名追踪缺口记录为后续扫描器增强项。

## 4. 迁移执行边界说明

因本环境无真机连接与 `ohpm` 安装权限且遵循仓库“不执行不受信任第三方项目脚本”的安全原则，本次按报告完成的是**离线静态迁移核查与改造方案映射**（核心依赖替换 `axios -> @ohos/axios ^2.2.15`，测试中 `fs`/`Buffer`/`CancelToken` 风险定位）；未宣称在真机/DevEco 上完成 `axios-mock-adapter` 全量测试套件运行。

## 5. 复现命令

```sh
git clone --depth 1 https://github.com/ctimmerm/axios-mock-adapter.git /tmp/axios-mock-adapter
git -C /tmp/axios-mock-adapter checkout 1b58f0f83bd404801db8813c9f2435df6e4fa8e8
node apps/cli/dist/index.js assess /tmp/axios-mock-adapter \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules data/rules-reviewed/harmonyos-6.0-api20-rules-v2.json \
  --knowledge data/knowledge-reviewed/developer-reviewed-v2-snapshot.json \
  --as-of 2026-12-22T12:00:00Z --format json
```
