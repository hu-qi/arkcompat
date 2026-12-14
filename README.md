# ArkCompat

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%5E22.13%20%7C%7C%20%5E24-brightgreen)](#环境要求)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)](tsconfig.base.json)

> HarmonyOS 三方库兼容性扫描与迁移评估工具链。确定性规则 + 版本化知识数据，输出可追溯的兼容性报告。

ArkCompat 面向前端与跨端开发者：扫描项目的 npm / pnpm / Yarn 依赖图与 JS / TS / ArkTS(`.ets`) 源码，按目标 HarmonyOS 运行时（`arkts` / `arkweb` / `react-native`）、系统版本与 API Level 产出兼容性清单，并对迁移给出有证据支撑的评估。

**核心立场：不做猜测性结论。** 静态观测不会被自动升级成「兼容」判断；无法判定时显式输出 `unknown`，每条 finding 都携带目标画像、规则/数据版本与证据位置。包名与 OHPM 中同名包的存在都不是兼容证据。

## 它解决什么问题

把「这个 npm 库在 HarmonyOS 上能不能用、我代码里哪些调用有风险、哪些端还没迁」变成一次可复现、可 diff、可进 CI 的扫描结果，而不是口头经验。

- **依赖侧**：解析锁文件得到部分依赖图，暴露声明区、别名、workspace 投影与 semver 不一致。
- **源码侧**：AST + 符号解析统计 import / require / 构造 / 类型引用与调用点。
- **目标侧**：运行时 + release + API Level 组合成显式 target profile，而不是一个模糊的「鸿蒙」。
- **输出侧**：JSON 是唯一事实源，Markdown 与 SARIF 由它派生。

## 能力与边界

| 能力 | 现状 |
| --- | --- |
| 依赖图解析 | npm v2/v3（含部分 workspace）、pnpm v9、Yarn Classic v1、Yarn Berry v8；其他版本与跨 workspace 安装/链接解析未实现 |
| 声明与版本校验 | 标准 semver 声明对照记录版本，不一致显式标为 `mismatch`；tag / 非 semver / extglob 选择器未支持 |
| 源码 API 清单 | JS/JSX/TS/TSX/MJS/MTS/CJS/CTS，import/export、动态 import、未遮蔽 `require`、import-equals、类型引用与导入符号的调用/构造点 |
| ETS 支持 | 部分 ArkUI 感知清单；ArkTS 类型检查、SDK 解析、DSL 语义未评估，限制在报告内显式列出 |
| 静态 API 规则 | 可选，由调用方显式提供规则快照；仓库自带一份 API 20 规则集，默认 `scan` 不加载规则 |
| 报告 | JSON schema 0.12.0（实验）、Markdown、SARIF |
| 兼容性结论 | 默认全部 `unknown`；替代关系知识库当前只有候选数据，尚无独立评审的已验证映射 |
| 执行安全 | 只读本地文件，不安装依赖、不执行项目脚本；URL 与本地路径标识符脱敏 |

完整实现范围、限制与资源上限见[扫描能力说明](docs/SCANNER-SLICE.md)、[源码 API 清单](docs/SOURCE-API-INVENTORY.md)与[报告格式](docs/REPORT-FORMATS.md)。

## 环境要求

- Node.js `^22.13.0`（22 系列）或 `^24`
- pnpm `10.34.9`（`packageManager` 已固定，建议 `corepack enable`）

便携 CLI 与 VSIX **不内嵌 Node**，目标机器必须自备上述 Node；DevEco 插件使用 IDE 自带的 `tools/node/bin/node`。

## 快速开始

```bash
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check   # 格式、ESLint、类型、测试、Schema 与文档完整性
```

扫描一个示例项目：

```bash
node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0
```

输出默认是 JSON；拿一条 finding 的 ID 追问证据：

```bash
node apps/cli/dist/index.js explain fixtures/developer/source-api \
  --finding-id <sha256> --runtime arkts --release 6.0.0
```

退出码 `0` 只表示**清单生成成功**，不代表兼容性通过；致命错误退 `1`，stderr 给诊断、stdout 保持为空。

## CLI 命令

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

## 多个接入入口

同一套扫描引擎，客户端不重复实现兼容性逻辑：

| 入口 | 运行方式 | 文档 |
| --- | --- | --- |
| CLI | `node apps/cli/dist/index.js` | [CLI 能力说明](docs/SCANNER-SLICE.md) |
| 本地 Web 查看器 | `pnpm web` → `http://127.0.0.1:4318`，报告在浏览器内读取，不上传 | [Web viewer](docs/LOCAL-REPORT-VIEWER.md) |
| MCP Server | `node apps/mcp/dist/index.js --workspace <abs> --allow-report-access` | [MCP 适配器](docs/LOCAL-MCP.md) |
| VS Code / Cursor | 扩展命令 `ArkCompat: Scan Local Workspace`，把 finding 显示为 Problems 诊断 | [VS Code 宿主](docs/LOCAL-VSCODE.md) |
| DevEco Studio | 本地磁盘安装插件，用 IDE 自带 Node 调用打包的 CLI | [DevEco 可行性](docs/DEVECO-FEASIBILITY.md) |
| CI | 复合 action `.github/actions/arkcompat-scan`，输出 report path | [CI action](docs/LOCAL-CI-ACTION.md) |

发布制品（便携 CLI、VSIX、DevEco ZIP、Web 包、SBOM 与校验和）见 [v0.1.1 发布说明](docs/RELEASE-0.1.1.md)；插件市场上架与 npm registry 发布尚未进行。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `packages/contracts` | 公共 TypeScript 类型与 JSON Schema（报告为 0.12.0） |
| `packages/core` | 唯一扫描引擎：解析、清单、分类 |
| `packages/knowledge` | 知识库元数据的校验、匹配与导出 |
| `packages/evaluation` | 描述性评估工具，只给计数，不给验收结论 |
| `apps/cli` `apps/web` `apps/mcp` `apps/vscode` `apps/deveco` `apps/evaluate` | 各形态入口，仅负责参数与序列化 |
| `data/rules` `data/knowledge` | 版本化规则与候选知识数据，含完整性哈希 |
| `fixtures/developer` | 开发者 fixture；**不构成**独立准确率基准 |
| `docs` | PRD、架构、质量门禁、各类适配器说明与证据 |

## 设计约束

这些是项目不可协商的底线，欢迎用 Issue 挑战论证，但不接受绕过：

- 仅凭包名或 OHPM 中的静态存在，不得给出「兼容」结论。
- 每条 finding 必须带 target profile、规则/数据版本与证据；不确定性必须可见。
- AI 建议不等于代码执行验证；把源码发送到远端模型前必须取得同意。
- 测试结论只能来自独立标注样本，不能只来自与实现一起写的 fixture。
- 扫描不执行三方包脚本，默认本地处理，产物中的文件名与令牌需脱敏。

## 项目状态

当前为 **v0.1.1 工程预览**，不是生产可用版本。

- 工程交付包 E1–E8：**8/8 完成**（功能、验证、制品与使用文档已交付）。
- 含三个验收关键包（已验证替代关系目录、独立准确率评测、正式验收签字）的对外口径：**8/11（72.7%）**，这三项仍为 0 且保留在分母内。
- 原始 A1–A5 验收指标：**0/5（0%）**。
- 默认扫描结论为 `unknown`；知识库为候选数据，尚未包含独立评审的已验证替代关系。

口径、公式、门禁输出与敏感性分析见[进度复核](docs/PROGRESS-SNAPSHOT-2026-12-10.md)，完成清单与复现步骤见[工程交付记录](docs/ENGINEERING-DELIVERY.md)；里程碑与出口门禁见 [ROADMAP](ROADMAP.md)。这里的「已验证」只指所列工程任务与 CI 通过，不代表准确率验收、运行时支持或发布批准。

2026-11-13 的证据复核发现过往一次发布 PR（#119）的正式验收结论不成立（作者 fixture 不是独立 holdout、入口投影不是宿主实测、生成的签字不代表实际评审），该结论已撤回并保留记录：见[验收纠正](docs/ACCEPTANCE-CORRECTION.md)。

## 文档

- [产品需求](docs/PRD.md) · [架构](docs/ARCHITECTURE.md) · [质量门禁](docs/QUALITY-GATES.md) · [CI 策略](docs/CI-STRATEGY.md)
- [依赖图适配器](docs/NPM-LOCKFILES.md)：[npm](docs/NPM-LOCKFILES.md) / [pnpm](docs/PNPM-LOCKFILES.md) / [Yarn](docs/YARN-LOCKFILES.md) / [Berry](docs/YARN-BERRY-LOCKFILES.md) / [OHPM](docs/OHPM-MANIFESTS.md)
- [本地静态 API 规则](docs/LOCAL-API-RULES.md) · [知识库语义](docs/KNOWLEDGE-SEMANTICS.md) · [评估工具](docs/EVALUATION-HARNESS.md)
- [目标矩阵](docs/TARGET-MATRIX.md) · [扫描安全边界](docs/SCANNER-SECURITY.md) · [供应链审计](docs/SUPPLY-CHAIN-AUDIT.md)
- [开放决策](docs/DECISIONS.md) · [路线图](ROADMAP.md) · [贡献指南](CONTRIBUTING.md) · [代理开发约定](AGENTS.md)

## 参与贡献

欢迎聚焦、可复现的贡献。开 Issue 时请给出目标 HarmonyOS release / API Level、运行时、最小复现、期望与实际分类、权威来源与受影响版本区间；新增替代关系需要版本、运行时支持、功能对齐、来源许可和最后核验日期的证据。

PR 需绑定 Issue、带回归测试与至少一个负例、不引入基于命名的兼容假设，并通过 CI。完整流程、安全与隐私要求见 [CONTRIBUTING](CONTRIBUTING.md)。请勿上传私有项目文件、令牌、私有 registry 凭据或未授权代码。

## 许可证与商标

原创贡献使用 [MIT](LICENSE)；第三方材料保留各自条款。本项目是独立社区项目。HarmonyOS、DevEco Studio、ArkTS、ArkUI 等名称是其各自权利人的商标，此处仅用于描述兼容目标。
