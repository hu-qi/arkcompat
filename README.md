# ArkCompat

简体中文 · [English](README.en.md)

[![CI](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml/badge.svg)](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

ArkCompat 是一款面向 HarmonyOS 的静态分析工具，用于检查 JavaScript、TypeScript 项目的依赖和 API 调用，定位迁移到 ArkTS 或 ArkWeb 时需要修改的代码。

## 特性

- **依赖分析**　读取 npm、pnpm、Yarn 和 OHPM 的依赖声明与锁文件，检查声明版本与锁定版本是否一致。
- **API 检查**　跟踪导入别名和调用位置，按目标运行时、系统版本和 API Level 匹配静态规则。
- **报告导出**　生成 JSON、Markdown 或 SARIF 清单，供本地查看器、编辑器和 CI 使用。

扫描在本地完成，不安装被扫项目的依赖，也不运行项目脚本。

## 安装

准备 Node.js 22.13+（22.x）或 24.x。下载 [便携 CLI v0.1.1](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-cli-portable.tar.gz)，在下载目录解压。

```sh
mkdir arkcompat-cli
tar -xzf arkcompat-cli-portable.tar.gz -C arkcompat-cli
cd arkcompat-cli
node dist/index.js --version
```

[所有发布包及校验和](https://github.com/hu-qi/arkcompat/releases) · [编辑器插件](#集成) · [从源码构建](#参与开发)

## 快速开始

在解压后的 `arkcompat-cli` 目录运行以下命令，将 `../my-app` 换成包含 `package.json` 或 `oh-package.json5` 的项目目录。

```sh
node dist/index.js scan ../my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown > report.md
```

打开 `report.md` 查看依赖、导入和 API 调用的文件位置。**`scan` 只生成清单**，因此兼容性状态均为 `unknown`。要判断哪些调用命中了不兼容规则，请使用 `api-rules`。

## 使用方法

### 检查 API 兼容性

下载 [HarmonyOS 6.0 / API 20 规则文件](https://raw.githubusercontent.com/hu-qi/arkcompat/v0.1.1/data/rules/harmonyos-6.0-api20-rules.json)，保留原文件名，放到 `arkcompat-cli` 目录。

```sh
node dist/index.js api-rules ../my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules harmonyos-6.0-api20-rules.json
```

以仓库中的 [source-api](fixtures/developer/source-api) 为例，以上规则在 ArkTS 下检查到 4 处调用。下表按源码位置整理了 JSON 输出。

| 位置 | 源码调用 | 静态检查结果 |
| --- | --- | --- |
| [imports.ts:7](fixtures/developer/source-api/src/imports.ts#L7) | `fs.readFileSync(…)` | `incompatible` · 命中 `node:fs` 规则 |
| [imports.ts:8](fixtures/developer/source-api/src/imports.ts#L8) | `read(…)` | `incompatible` · 命中 `node:fs/promises` 规则 |
| [imports.ts:9](fixtures/developer/source-api/src/imports.ts#L9) | `client?.get?.(…)` | `unknown` · 没有匹配的规则 |
| [loader.cjs:3](fixtures/developer/source-api/src/loader.cjs#L3) | `makePath(…)` | `unknown` · 没有匹配的规则 |

第 8 行的 `read` 是 [`readFile` 的导入别名](fixtures/developer/source-api/src/imports.ts#L2)。第 10 行的同名函数来自参数，扫描器不会把它归到 `node:fs/promises`。

命中规则时，查看 `results` 中的 `ruleId` 和 `recommendedAction`。结果为 `unknown` 时，查看 `reason`。例如，`no-exact-rule` 表示没有匹配的规则，`missing-api-level` 表示缺少 API Level。静态规则仅覆盖部分 API，改写后仍需在目标环境验证。

### 查看报告

`scan` 默认输出 JSON。将清单保存为文件，可在[本地 Web 查看器](docs/LOCAL-REPORT-VIEWER.md)中打开。

```sh
node dist/index.js scan ../my-app \
  --runtime arkts --release 6.0.0 --api-level 20 > report.json
```

`scan` 退出码为 `0` 表示清单生成成功，不能据此判断项目兼容。致命错误返回 `1`，诊断写入 stderr，stdout 为空。

### CLI 参考

| 命令 | 用途 | 常用参数 |
| --- | --- | --- |
| `scan` | 列出依赖和源码调用 | `--exclude`、`--format json\|markdown\|sarif\|summary` |
| `api-rules` | 逐条检查 API 调用 | `--rules`、`--exclude` |
| `explain` | 查看清单中单条记录的依据 | `--finding-id` |
| `assess` | 汇总清单、规则结果和候选替代库 | `--rules`、`--knowledge`、`--as-of`、`--exclude`、`--format json\|markdown\|summary` |
| `summarize` | 离线将既有 `report.json` 汇总为可读摘要 | `--format markdown\|json` |
| `catalog` | 离线检索项目依赖或单个包在 OHPM/npm 交叉样本与全量注册表中的候选记录 | `--catalog`、`--ohpm-registry`、`--transitive`、`--format markdown\|json` |

以上命令均需指定项目目录、`--runtime` 和 `--release`（`summarize` 仅需报告文件路径）。`--api-level` 需单独传入（建议优先对比 API 20 与 API 26，详见 [API 版本选型与迁移指导](docs/API-VERSION-GUIDE.md)）。CLI 接受 `arkts`、`arkweb` 和 `react-native`，示例规则只覆盖前两种运行时。运行 `node dist/index.js --help` 查看完整用法。

### 常见排障与边界说明

- **为什么扫描结果大量显示 `unknown`？**　`scan` 仅产出清单，不会自动套用规则或知识库；请使用 `assess` 并显式传入 `--rules`、`--knowledge` 和 `--as-of`（可加 `--format summary` 直接查看前置汇总与原因分布）。对于已存在的超大 `report.json`，直接运行 `summarize <report.json>` 即可秒级生成摘要。
- **文件体积限制是多少？**　源码与清单单文件上限为 **1 MiB**，根锁文件上限为 **8 MiB**，整仓总读取预算为 **32 MiB**，且拒绝符号链接与脚本执行。
- **候选记录为何不直接显示为推荐替代？**　知识快照中 `review.state: "candidate"` 的记录未经人工核验与目标运行时验证，引擎默认将其排除在 `recommended-substitute` 之外，并在摘要中单独统计 `candidateHits`。

## 集成

| 入口 | 使用方式 |
| --- | --- |
| [VS Code / Cursor](docs/LOCAL-VSCODE.md) | 安装 [VSIX](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-vscode.vsix)，在用户设置中配置 `arkcompat.nodePath`，执行 `ArkCompat: Scan Local Workspace` |
| [DevEco Studio](docs/DEVECO-FEASIBILITY.md) | 通过 `Install Plugin from Disk` 安装 [插件 ZIP](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-deveco.zip)。已测试环境为 macOS arm64、DevEco Studio 26.0.0.865 |
| [Web](docs/LOCAL-REPORT-VIEWER.md) | 单独解压 [查看器](https://github.com/hu-qi/arkcompat/releases/download/v0.1.1/arkcompat-web.tar.gz)，运行 `node server.mjs`，在浏览器中打开 `http://127.0.0.1:4318` 并导入清单 |
| [MCP](docs/LOCAL-MCP.md) | 从源码构建后启动本地服务，通过 `--workspace` 指定可访问目录 |
| [GitHub Actions](docs/LOCAL-CI-ACTION.md) | 使用仓库中的复合 Action，通过 `report-path` 获取 JSON 清单 |

## 文档

- 依赖解析支持 [npm v2/v3](docs/NPM-LOCKFILES.md)、[pnpm v9](docs/PNPM-LOCKFILES.md)、[Yarn Classic v1](docs/YARN-LOCKFILES.md)、[Yarn Berry v8](docs/YARN-BERRY-LOCKFILES.md) 和 [OHPM v3](docs/OHPM-LOCKFILES.md) 锁文件。两种清单同时存在时，优先读取 `package.json`。[OHPM 工程说明](docs/OHPM-MANIFESTS.md)
- [源码分析](docs/SOURCE-API-INVENTORY.md)与[静态规则](docs/LOCAL-API-RULES.md)说明了支持的语法和匹配方式。`.ets` 只支持部分语法分析，不执行 ArkTS 类型检查。
- [替代库知识库](docs/KNOWLEDGE-SEMANTICS.md)目前只收录候选关系，使用前需核对版本、接口和运行环境。扩充流程见[样本采集与知识库扩充指南](docs/KNOWLEDGE-EXPANSION-GUIDE.md)与[实测索引报告](docs/CATALOG-REPORT-2026-12-19.md)。
- [API 版本选型与迁移指导](docs/API-VERSION-GUIDE.md)说明了 HarmonyOS 6.0 / API 20 基线与最新 7.0 / API 26 目标的选型、SemVer 变更与核查清单。
- [系统测试方法论与回归矩阵](docs/TESTING-METHODOLOGY.md)说明了黑白盒回归、负例边界及自定义规则/知识库校验流程。
- [真实开源项目扫描实测报告](docs/REAL-WORLD-SCAN-REPORT-2026-12-19.md)记录了对多个真实开源仓库的离线扫描结果与局限性。
- [报告格式](docs/REPORT-FORMATS.md) · [扫描安全](docs/SCANNER-SECURITY.md) · [架构](docs/ARCHITECTURE.md) · [路线图](ROADMAP.md)

## 参与开发

从源码构建需要 pnpm 10.34.9。以下命令同时运行仓库检查。

```sh
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

在仓库根目录使用 `node apps/cli/dist/index.js` 运行 CLI。将上面的项目路径改为 `fixtures/developer/source-api`，规则路径改为 `data/rules/harmonyos-6.0-api20-rules.json`，即可复现示例。

请通过 [Issues](https://github.com/hu-qi/arkcompat/issues) 反馈问题。报告误报或漏报时，请附上脱敏后的最小示例、运行时、系统版本、API Level 和预期结果。提交改动前请阅读[贡献指南](CONTRIBUTING.md)。

## 许可证与商标

原创贡献使用 [MIT](LICENSE)，第三方材料保留各自条款。ArkCompat 是独立社区项目。HarmonyOS、DevEco Studio、ArkTS、ArkUI 等商标归各自权利人所有，仅用于说明兼容目标。
