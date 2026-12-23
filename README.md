# ArkCompat

[简体中文](README.md) · [English](README.en.md)

[![npm version](https://img.shields.io/npm/v/@arkcompat/cli.svg)](https://www.npmjs.com/package/@arkcompat/cli)
[![GitHub Release](https://img.shields.io/github/v/release/hu-qi/arkcompat)](https://github.com/hu-qi/arkcompat/releases/tag/v0.2.0)
[![CI](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml/badge.svg)](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.13%20%7C%7C%20%3E%3D24-brightgreen.svg)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**ArkCompat** 是一款面向 HarmonyOS（ArkTS / ArkWeb）的离线静态兼容性分析引擎与命令行工具。它无需安装目标项目依赖或执行任何脚本，即可解析多生态依赖图与源码 API 调用，结合版本化规则与已核验的 NPM↔OHPM 替代知识库，输出结构化迁移评估报告。

---

## 核心特性

- **零执行安全扫描**：纯本地文件读取，不运行 `preinstall`/`postinstall`/`prepare` 等生命周期脚本，不执行被扫源码，默认不联网、不上传源码。
- **多生态依赖解析**：支持 **npm (v2/v3)**、**pnpm (v9)**、**Yarn Classic (v1)**、**Yarn Berry (v8)** 与 **OHPM (v3)** 声明与锁文件，校验声明版本与锁定版本一致性并标记 `mismatch` / 未解析项。
- **精确源码 API 清单**：基于固定 TypeScript 5.9.3 Compiler API 追踪默认/具名/命名空间导入、CommonJS `require`、`await import()`、最多 32 层 `const` 别名及 `.ets` 部分语法，使用词法符号区分同名局部变量遮蔽。
- **全版本静态规则引擎**：内置 [harmonyos-api-rules.json](data/rules/harmonyos-api-rules.json)（**1,266** 条规则），覆盖 **API 12–26**、68 个 Node 内置模块（`arkts` + `arkweb`）及 833 个明确 DOM 全局 API。
- **证据驱动的知识库与目录索引**：内置 [package-compatibility.json](data/knowledge/package-compatibility.json)（**18** 条记录，含 **16** 条已核验替代映射）以及 **5,311** 个全量 OHPM 包与 **Top 3,000** npm 包交叉检索索引。
- **多端薄入口**：单一引擎 `@arkcompat/core` 驱动 CLI、VS Code / Cursor、DevEco Studio、本地 Web 查看器、MCP stdio 服务与 GitHub Actions。

---

## 安装与快速开始

需要 **Node.js `22.13+`** 或 **`24.x`**。

### 方式一：通过 npm 直接运行（推荐）

```sh
# 无需全局安装，直接运行
npx @arkcompat/cli --version

# 或全局安装
npm install -g @arkcompat/cli
arkcompat --version
```

### 方式二：下载便携版离线包（v0.2.0）

从 [GitHub Releases](https://github.com/hu-qi/arkcompat/releases/tag/v0.2.0) 或 [AtomGit Releases](https://atomgit.com/huqi/arkcompat/releases/tag/v0.2.0) 下载 [`arkcompat-cli-portable.tar.gz`](https://github.com/hu-qi/arkcompat/releases/download/v0.2.0/arkcompat-cli-portable.tar.gz)：

```sh
mkdir -p arkcompat-cli && tar -xzf arkcompat-cli-portable.tar.gz -C arkcompat-cli
node arkcompat-cli/dist/index.js --version
```

### 快速评估一个项目

`@arkcompat/cli` 已内置静态规则与兼容性知识快照，可直接定位包内路径执行全流程评估（`assess`）：

```sh
# 1) 仅生成依赖与源码 API 清单（状态均为 unknown）
npx @arkcompat/cli scan ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown > scan.md

# 2) 使用内置规则与知识库执行完整评估（输出 Markdown 报告）
PKG_DIR="$(npm root -g)/@arkcompat/cli"
AS_OF="$(node -p "require('$PKG_DIR/data/knowledge/package-compatibility.json').generatedAt")"

arkcompat assess ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules "$PKG_DIR/data/rules/harmonyos-api-rules.json" \
  --knowledge "$PKG_DIR/data/knowledge/package-compatibility.json" \
  --as-of "$AS_OF" \
  --format markdown > assessment.md
```

> 更多 npm 使用示例（含局部安装路径写法）见 [CLI-NPM.md](docs/CLI-NPM.md)。

---

## 核心命令与示例

### 命令速览

| 命令 | 用途 | 常用参数 |
| --- | --- | --- |
| `scan` | 解析依赖图与源码 API 调用清单 | `--exclude`、`--format json\|markdown\|sarif\|summary` |
| `api-rules` | 使用指定规则快照逐条检查 API 兼容性 | `--rules`、`--exclude` |
| `assess` | 汇总清单、规则匹配与知识库替代建议 | `--rules`、`--knowledge`、`--as-of`、`--cumulative-api-level`、`--ohpm-registry`、`--format json\|markdown\|summary` |
| `catalog` | 离线检索依赖在 OHPM/npm 交叉索引中的候选包 | `--catalog`、`--ohpm-registry`、`--transitive`、`--format markdown\|json` |
| `explain` | 依据 64 位 `finding-id` 回溯单条发现证据 | `--finding-id` |
| `summarize` | 将已生成的 `report.json` 离线汇总为摘要 | `--format markdown\|json` |

### 源码分析示例

以仓库中的 [source-api](fixtures/developer/source-api) 样例为例，针对 `arkts` / HarmonyOS `6.0.0` / API `20` 执行 `api-rules` 会识别出 4 处调用：

| 源码位置 | 调用表达式 | 静态检查结果 |
| --- | --- | --- |
| [imports.ts:7](fixtures/developer/source-api/src/imports.ts#L7) | `fs.readFileSync(…)` | `incompatible` · 命中 `node:fs` 规则 |
| [imports.ts:8](fixtures/developer/source-api/src/imports.ts#L8) | `read(…)` | `incompatible` · 命中 `node:fs/promises` 规则（[别名追踪](fixtures/developer/source-api/src/imports.ts#L2)） |
| [imports.ts:9](fixtures/developer/source-api/src/imports.ts#L9) | `client?.get?.(…)` | `unknown` · `no-exact-rule` |
| [loader.cjs:3](fixtures/developer/source-api/src/loader.cjs#L3) | `makePath(…)` | `unknown` · `no-exact-rule` |

第 10 行的同名 `read` 来自局部参数遮蔽，扫描器不会将其误判为 `node:fs/promises`。静态命中结果证据层级为 `rule-static`，代码改写后仍需在目标设备或模拟器中实测验证。

### 常用排障与安全边界

- **为什么 `scan` 输出大量 `unknown`？** `scan` 只产出可追溯清单，不套用规则或知识库；请使用 `api-rules` 或 `assess`。
- **为什么候选记录不直接推荐替代？** 知识快照中 `review.state: "candidate"` 的条目未经人工复核，默认排除在 `recommended-substitute` 之外，仅在摘要 `candidateHits` 中统计。
- **输入规模与安全上限**：源码/清单单文件上限 **1 MiB**，根锁文件上限 **8 MiB**，整仓总读取预算 **32 MiB**（目录深度 ≤ 64、条目 ≤ 10,000），规则快照上限 **16 MiB / 20,000 条**，知识快照上限 **32 MiB / 10,000 条**；遇到符号链接、特殊文件或越界输入时 fail closed（非零退出且不输出部分报告），凭据 URL 在 JSON / Markdown / SARIF 中统一脱敏。

---

## 多端集成

| 平台 / 入口 | 快速接入 | 说明文档 |
| --- | --- | --- |
| **VS Code / Cursor** | 下载安装 [`arkcompat-vscode.vsix`](https://github.com/hu-qi/arkcompat/releases/download/v0.2.0/arkcompat-vscode.vsix)，配置 `arkcompat.nodePath` 后执行 `ArkCompat: Scan Local Workspace` | [LOCAL-VSCODE.md](docs/LOCAL-VSCODE.md) |
| **本地 Web 查看器** | 解压 [`arkcompat-web.tar.gz`](https://github.com/hu-qi/arkcompat/releases/download/v0.2.0/arkcompat-web.tar.gz)，运行 `node server.mjs` 并访问 `http://127.0.0.1:4318` | [LOCAL-REPORT-VIEWER.md](docs/LOCAL-REPORT-VIEWER.md) |
| **MCP Server (stdio)** | 基于 `@arkcompat/mcp` 启动本地 stdio 服务（支持 `compat.scan` / `compat.explain` / `compat.summarize` / `compat.query_knowledge`） | [LOCAL-MCP.md](docs/LOCAL-MCP.md) · [MCP-NPM.md](docs/MCP-NPM.md) |
| **DevEco Studio** | 参考打包脚本 `pnpm package:deveco`（已验证 macOS arm64 DevEco Studio 26.0.0.865） | [DEVECO-FEASIBILITY.md](docs/DEVECO-FEASIBILITY.md) |
| **GitHub Actions** | 使用仓库复合 Action `.github/actions/arkcompat-scan` 输出 `report-path` | [LOCAL-CI-ACTION.md](docs/LOCAL-CI-ACTION.md) |

---

## 架构与数据流

```text
输入                                       核心引擎                              输出
manifest + lockfile + 源码  ──┐
目标环境 profile            ──┼──►  @arkcompat/core  ──►  canonical JSON ──►  CLI / npm
规则快照 / 知识快照          ──┘     ├─ 依赖图解析           (schema 0.12.0)   ├─ VS Code / Cursor
                                    ├─ 源码 API 清单        ├─ Markdown       ├─ DevEco Studio
                                    ├─ 静态规则匹配         └─ SARIF          ├─ Web 查看器
                                    ├─ assess 评估                            ├─ MCP stdio
                                    └─ explain / summarize                    └─ GitHub Actions

@arkcompat/contracts   共享 TypeScript 类型与 JSON Schema
@arkcompat/knowledge   知识快照校验、查询、规范化导出与 OHPM 证据投影
```

<details>
<summary>展开查看：核心模块与仓库目录结构</summary>

| 模块 | 职责 |
| --- | --- |
| **依赖解析** | 解析 npm/pnpm/Yarn/OHPM 清单与锁文件，校验标准 semver 声明并暴露 `mismatch` 或 `declarations-only` 覆盖度 |
| **源码分析** | 固定 TypeScript 5.9.3 Compiler API 解析 JS/TS/ETS，不加载项目 `tsconfig` 与外部声明 |
| **规则引擎** | 支持规则快照 `0.1.0` / `0.2.0`，按运行时、系统版本区间、API Level 范围与优先级裁决（同优先级冲突返回 `ambiguous-rule`） |
| **知识库** | 基于 `--as-of` 时间校验过期与审核状态，对 `oh-package.json5` 依赖自动跳过同名 npm 记录（`ohpm-source`） |
| **报告投影** | canonical JSON 为唯一事实源；Markdown 转义不可信文本，SARIF 对路径做 URI 编码且仅输出 `note` 级别 |

```text
arkcompat/
├── packages/
│   ├── contracts/   类型与 JSON Schema
│   ├── core/        扫描编排、依赖解析、源码分析、规则、评估、报告与解释
│   ├── knowledge/   知识快照校验、查询与规范化导出
│   └── evaluation/  评测预测与指标计算
├── apps/            cli / mcp / vscode / deveco / web / evaluate
├── data/
│   ├── rules/       harmonyos-api-rules.json（1,266 条规则）
│   ├── knowledge/   package-compatibility.json（18 条记录）
│   └── catalog/     OHPM 全量索引（5,311）与 npm Top 3000 交叉索引
├── fixtures/        回归与协议样例（不用于衡量真实项目准确率）
├── scripts/         规则提取、目录采集、文档/快照/发行校验脚本
├── tests/           65 个测试文件（733 个用例）
└── docs/            PRD、架构、测试方法论、实测报告与交付证据
```

</details>

---

## 文档索引

- **锁文件与工程支持**：[npm](docs/NPM-LOCKFILES.md) · [pnpm](docs/PNPM-LOCKFILES.md) · [Yarn Classic](docs/YARN-LOCKFILES.md) · [Yarn Berry](docs/YARN-BERRY-LOCKFILES.md) · [OHPM 锁文件](docs/OHPM-LOCKFILES.md) · [OHPM 清单](docs/OHPM-MANIFESTS.md)
- **规则、知识与版本指导**：[源码清单](docs/SOURCE-API-INVENTORY.md) · [静态规则](docs/LOCAL-API-RULES.md) · [知识库语义](docs/KNOWLEDGE-SEMANTICS.md) · [API 版本选型与迁移指南](docs/API-VERSION-GUIDE.md) · [数据流水线](docs/DATA-PIPELINE.md)
- **实测与工程质量**：[真实项目迁移评估](docs/REAL-PROJECTS-V3-EVAL-2026-12-22.md) · [真实开源项目扫描报告](docs/REAL-WORLD-SCAN-REPORT-2026-12-19.md) · [测试方法论](docs/TESTING-METHODOLOGY.md) · [工程交付说明](docs/ENGINEERING-DELIVERY.md) · [能力差异矩阵](docs/CAPABILITY-GAP-MATRIX.md)
- **设计规范**：[架构](docs/ARCHITECTURE.md) · [报告格式](docs/REPORT-FORMATS.md) · [扫描安全](docs/SCANNER-SECURITY.md) · [路线图](ROADMAP.md)

---

## 参与开发

从源码构建与运行全量校验需要 **pnpm 10.34.9**：

```sh
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

提交改动前请阅读 [贡献指南](CONTRIBUTING.md) 与 [开发规范](AGENTS.md)。反馈误报、漏报或规则建议时，请在 [Issues](https://github.com/hu-qi/arkcompat/issues) 中附上脱敏后的最小复现代码、目标运行时、HarmonyOS 版本与 API Level。

## 许可证与商标

原创代码基于 [MIT License](LICENSE) 开源，第三方材料遵循各自许可协议。ArkCompat 为独立社区项目；HarmonyOS、DevEco Studio、ArkTS、ArkUI 等商标归各自权利人所有，仅用于标识兼容目标。
