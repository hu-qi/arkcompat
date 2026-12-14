# ArkCompat

[![CI](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml/badge.svg)](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%5E22.13%20%7C%7C%20%5E24-brightgreen)](#环境要求)

> HarmonyOS 三方库兼容性扫描与迁移评估工具链。

ArkCompat 扫描项目的 npm / pnpm / Yarn 依赖图与 JS / TS / ArkTS(`.ets`) 源码，按目标 HarmonyOS 运行时（`arkts` / `arkweb` / `react-native`）、系统版本与 API Level 产出兼容性清单，并对迁移给出有证据支撑的评估。

核心立场是**不做猜测性结论**：静态观测不会被自动升级成「兼容」判断，无法判定时显式输出 `unknown`；每条 finding 都带目标画像、规则/数据版本与证据位置，包名或 OHPM 中同名包的存在都不是兼容证据。

> **状态**：v0.1.1 早期预览，报告 schema 为实验性的 0.12.0，默认扫描结论为 `unknown`，知识库当前只有候选数据。能力边界与验收口径见[扫描能力说明](docs/SCANNER-SLICE.md)与[进度复核](docs/PROGRESS-SNAPSHOT-2026-12-10.md)。

## 特性

| 能力 | 说明 |
| --- | --- |
| 依赖图解析 | npm v2/v3（含部分 workspace）、pnpm v9、Yarn Classic v1、Yarn Berry v8 |
| 声明与版本校验 | 标准 semver 声明对照记录版本，不一致显式标为 `mismatch` |
| 源码 API 清单 | JS/JSX/TS/TSX/MJS/MTS/CJS/CTS，含动态 import、未遮蔽 `require`、import-equals、类型引用与导入符号的调用/构造点 |
| ETS 支持 | 部分 ArkUI 感知清单，未评估处（ArkTS 类型检查、SDK 解析、DSL 语义）在报告内显式列出 |
| 静态 API 规则 | 可选，由调用方显式提供规则快照；默认 `scan` 不加载规则 |
| 报告 | JSON（唯一事实源）、Markdown、SARIF |
| 执行安全 | 只读本地文件，不安装依赖、不执行项目脚本；URL 与本地路径标识符脱敏 |

未覆盖的锁文件格式、跨 workspace 解析、数据流分析等已知缺口写在[扫描能力说明](docs/SCANNER-SLICE.md)与[源码 API 清单](docs/SOURCE-API-INVENTORY.md)。

## 环境要求

- Node.js `^22.13.0`（22 系列）或 `^24`
- pnpm `10.34.9`（`packageManager` 已固定，建议 `corepack enable`）

便携 CLI 与 VSIX **不内嵌 Node**，目标机器须自备上述 Node；DevEco 插件使用 IDE 自带的 `tools/node/bin/node`。

## 安装

从源码构建：

```bash
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check   # 格式、ESLint、类型、测试、Schema 与文档完整性
```

发布制品（便携 CLI、VS Code/Cursor VSIX、DevEco 插件 ZIP、Web 包、SBOM 与校验和）见 [releases](https://github.com/hu-qi/arkcompat/releases)；插件市场与 npm registry 尚未发布。

## 快速开始

```bash
node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0
```

输出默认是 JSON。拿一条 finding 的 ID 追问证据：

```bash
node apps/cli/dist/index.js explain fixtures/developer/source-api \
  --finding-id <sha256> --runtime arkts --release 6.0.0
```

退出码 `0` 只表示**清单生成成功**，不代表兼容性通过；致命错误退 `1`，stderr 给诊断、stdout 保持为空。

## CLI

| 命令 | 作用 |
| --- | --- |
| `scan <project>` | 生成确定性兼容性清单，`--format json\|markdown\|sarif` |
| `api-rules <project>` | 用调用方提供的规则快照评估源码 API 观测（`--rules`） |
| `explain <project>` | 在同一 target profile 下解释单条 finding 的证据与限制 |
| `assess <project>` | 组合扫描、可选规则与可选知识快照，输出评估结果 |
| `knowledge-export <snapshot.json>` | 校验并导出知识库快照的规范化 JSON |
| `ohpm-evidence <capture.json>` | 把 OHPM 抓取记录转成带来源的证据条目 |
| `--version` | 打印版本 |

运行时可选 `arkts` / `arkweb` / `react-native`；`--api-level` 只能显式传入，不会从 release 推断。传入的 release 是扫描上下文，不是 SDK 实测通过的证明。

## 集成

同一套扫描引擎，客户端不重复实现兼容性逻辑：

| 入口 | 运行方式 | 文档 |
| --- | --- | --- |
| CLI | `node apps/cli/dist/index.js` | [CLI 能力说明](docs/SCANNER-SLICE.md) |
| 本地 Web 查看器 | `pnpm web` → `http://127.0.0.1:4318`，报告在浏览器内读取，不上传 | [Web viewer](docs/LOCAL-REPORT-VIEWER.md) |
| MCP Server | `node apps/mcp/dist/index.js --workspace <abs> --allow-report-access` | [MCP 适配器](docs/LOCAL-MCP.md) |
| VS Code / Cursor | 扩展命令 `ArkCompat: Scan Local Workspace`，finding 显示为 Problems 诊断 | [VS Code 宿主](docs/LOCAL-VSCODE.md) |
| DevEco Studio | 本地磁盘安装插件，用 IDE 自带 Node 调用打包的 CLI | [DevEco 可行性](docs/DEVECO-FEASIBILITY.md) |
| CI | 复合 action `.github/actions/arkcompat-scan`，输出 report path | [CI action](docs/LOCAL-CI-ACTION.md) |

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `packages/contracts` | 公共 TypeScript 类型与 JSON Schema |
| `packages/core` | 唯一扫描引擎：解析、清单、分类 |
| `packages/knowledge` | 知识库元数据的校验、匹配与导出 |
| `packages/evaluation` | 描述性评估工具，只给计数，不给验收结论 |
| `apps/*` | CLI、Web、MCP、VS Code、DevEco、evaluate 等入口，仅负责参数与序列化 |
| `data/rules` `data/knowledge` | 版本化规则与候选知识数据，含完整性哈希 |
| `fixtures/developer` | 开发者 fixture |
| `docs` | PRD、架构、质量门禁、适配器说明与证据 |

## 文档

- [产品需求](docs/PRD.md) · [架构](docs/ARCHITECTURE.md) · [质量门禁](docs/QUALITY-GATES.md) · [CI 策略](docs/CI-STRATEGY.md)
- 依赖图：[npm](docs/NPM-LOCKFILES.md) / [pnpm](docs/PNPM-LOCKFILES.md) / [Yarn](docs/YARN-LOCKFILES.md) / [Berry](docs/YARN-BERRY-LOCKFILES.md) / [OHPM](docs/OHPM-MANIFESTS.md)
- [本地静态 API 规则](docs/LOCAL-API-RULES.md) · [知识库语义](docs/KNOWLEDGE-SEMANTICS.md) · [评估工具](docs/EVALUATION-HARNESS.md)
- [目标矩阵](docs/TARGET-MATRIX.md) · [扫描安全边界](docs/SCANNER-SECURITY.md) · [供应链审计](docs/SUPPLY-CHAIN-AUDIT.md)
- [路线图](ROADMAP.md) · [开放决策](docs/DECISIONS.md) · [代理开发约定](AGENTS.md)

## 贡献

欢迎聚焦、可复现的贡献。开 Issue 时请给出目标 HarmonyOS release / API Level、运行时、最小复现、期望与实际分类、权威来源与受影响版本区间；新增替代关系需要版本、运行时支持、功能对齐、来源许可和最后核验日期的证据。

PR 需绑定 Issue、带回归测试与至少一个负例、不引入基于命名的兼容假设，并通过 CI。完整流程、安全与隐私要求见 [CONTRIBUTING](CONTRIBUTING.md)；请不要上传私有项目文件、令牌、私有 registry 凭据或未授权代码。

## 许可证与商标

原创贡献使用 [MIT](LICENSE)；第三方材料保留各自条款。本项目是独立社区项目。HarmonyOS、DevEco Studio、ArkTS、ArkUI 等名称是其各自权利人的商标，此处仅用于描述兼容目标。
