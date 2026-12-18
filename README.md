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

## 架构与工作原理

### 设计原则

- **单一引擎，多个薄入口**　依赖解析、源码分析、规则匹配、知识查询和报告生成只在 `@arkcompat/core` 实现。CLI、VS Code/Cursor、DevEco、Web、MCP 与 GitHub Actions 只负责参数校验、结果展示和进程桥接，不各自实现兼容性判断。
- **证据优先，未知即未知**　扫描只产出可追溯的清单。没有规则或知识证据时状态保持 `unknown`，不会因为同名 OHPM 包缺失就推断不兼容；每条结果都携带目标环境（运行时、系统版本、API Level）和证据层级。当前静态结果固定为 `rule-static`，不等于构建通过或真机验证。
- **本地优先，不执行被扫代码**　只读取文件，不安装依赖，不运行 `preinstall`、`install`、`postinstall`、`prepare` 等生命周期脚本，也不执行被扫源码；不发起网络请求，不默认上传源码或调用远程模型。
- **确定性**　相同输入与固定快照必须产生语义一致的结果；JSON 是唯一事实来源，Markdown 和 SARIF 只是它的投影；知识快照导出按 ID 和键的固定顺序规范化。
- **边界显式**　动态语法、不支持的锁文件结构、解析不完整的模块等都以 limitation 或明确的 `unknown` 原因暴露，而不是静默跳过或猜测。

### 总体架构

```text
输入                                       核心引擎                              输出
manifest + lockfile + 源码  ──┐
目标环境 profile            ──┼──►  @arkcompat/core  ──►  canonical JSON ──►  CLI
规则快照 / 知识快照          ──┘     ├─ 依赖解析             (schema 0.12.0)   ├─ VS Code / Cursor
                                    ├─ 源码 API 清单        ├─ Markdown       ├─ DevEco Studio
                                    ├─ 静态规则匹配         └─ SARIF          ├─ Web 查看器
                                    ├─ assess 评估                            ├─ MCP
                                    └─ explain 解释                           └─ CI Action

@arkcompat/contracts   类型与 JSON Schema，供所有模块共享
@arkcompat/knowledge   快照校验、查询、规范化导出，被 core / Web / MCP 复用
```

### 数据流

1. **清单（`scan`）**　读取项目清单、锁文件和源码，输出包含依赖图、模块引用、API 调用位置和全部 limitations 的 canonical JSON。此时所有发现的状态都是 `unknown`。
2. **规则检查（`api-rules`）**　在同一份扫描结果上显式套用本地规则快照，得到带 `ruleId`、`recommendedAction` 和未知原因的逐条静态结果。
3. **评估（`assess`）**　合并清单、规则结果与知识候选，并按 `--as-of` 决策时间查询知识快照。
4. **解释与投影（`explain` / `formatReport`）**　`explain` 通过 64 位 `finding-id` 重跑同一扫描并关联证据；报告适配器把 canonical JSON 投影为 Markdown 或 SARIF，不改变任何结论。

### 核心模块

| 模块 | 职责 | 关键行为 |
| --- | --- | --- |
| 依赖解析 | 读取声明与锁文件，构建直接/传递依赖和 workspace 关系 | 支持 npm v2/v3、pnpm v9、Yarn Classic v1、Yarn Berry v8、OHPM v3；处理别名、`npm:` alias、peer/optional/link；对标准 semver 声明校验锁定版本并显式标注 `mismatch` 或未解析 |
| 源码分析 | 从 JS/TS/ETS 提取导入绑定与 API 调用位置 | 固定 TypeScript 5.9.3 Compiler API；只分析传入的源码文本，不加载项目 `tsconfig`、外部声明或注册表；用词法符号区分导入与同名局部变量 |
| 规则引擎 | 按目标环境匹配版本化规则 | 规则快照 0.1.0（精确匹配）或 0.2.0（semver 区间、`pathMatch`、`kind`、`classification`、`priority`）；重叠规则按优先级裁决，同优先级冲突返回 `ambiguous-rule` |
| 知识库 | 校验、查询和导出 NPM↔OHPM 候选关系 | 需显式指定快照和决策时间；精确 semver 与目标 profile 匹配；过期、未评审、不匹配的记录按原因排除，多条同时命中则整体保留为 `ambiguous-match` |
| 报告与解释 | 生成稳定的 JSON/Markdown/SARIF 与单条解释 | canonical JSON 为唯一事实源；Markdown 转义不可信文本，SARIF 对路径做 URI 编码且不输出绝对路径或源码片段 |

### 各环节的工作方式

**依赖解析**　两种清单同时存在时优先读取 `package.json`。锁文件无法解析或覆盖不全时，报告中保留 `declarations-only` 等覆盖度标识，不声称传递依赖完整。

**源码 API 清单**　跟踪默认、具名、命名空间导入、CommonJS `require`、`await import()`、TS `import =`、静态成员访问、可选调用和最多 32 层的 `const` 别名；记录访问路径（如 `["default","get"]`、`["*","readFile"]`、`["readFile"]`），不序列化参数或源码片段。被局部参数遮蔽的同名导入不会计入；动态键、可变别名、跨文件 dataflow 等无法确定来源的写法输出显式 limitation 并保持 `unknown`。`.ets` 文件通过同长度 `struct`→`class` 归一化和受限的导入文本回退做部分分析，不执行 ArkTS 类型检查，ArkUI DSL 语法通过 limitation 披露。

**静态规则匹配**　规则按模块 specifier、成员路径（`exact` / `prefix` / `module`）、调用类型（`call` / `construct` / `any`）以及运行时、系统版本区间和 API Level 范围匹配。缺少目标上下文、没有匹配规则、同优先级规则重叠都有不同的 `unknown` 原因。每条结果保留全部观察项和完整分母；快照大小限制为 1 MiB、1,000 条规则，输出附带快照 ID 与输入 UTF-8 的 SHA-256。静态命中只说明命中了规则，改写后仍需在目标环境验证。

**知识库与评估**　内置的真实来源记录目前均为 `candidate` 且未激活，因此不会从内置数据产生替代推荐；只有经过评审的合成记录会用于测试推荐逻辑。来自 `oh-package.json5` 的依赖不会被套用同名 npm 记录（原因 `ohpm-source`）。匹配到记录也只是元数据，不代表已验证的功能等价或可用替代。

**报告与安全边界**　Markdown 与 SARIF 是清单发现的定向投影：SARIF 结果一律为 informational/note，不引入风险或错误分级；凭据 URL 在 JSON、Markdown 和 SARIF 中均被脱敏。扫描把项目数据当作不可信输入：跳过内部符号链接和特殊文件；固定上限（单文件 1 MiB、总输入 32 MiB、目录深度 64、访问条目 10,000）越界时 fail closed，返回非零退出码且不输出部分报告；致命错误只向 stderr 写入稳定诊断，不回显私有路径或源码。协作式超时只在异步边界检查，不会中断已开始的同步解析。

### 仓库结构

```text
arkcompat/
├── packages/
│   ├── contracts/   类型与 JSON Schema（scan / api-rules / knowledge / assessment / explanation）
│   ├── core/        扫描编排、依赖解析、源码分析、规则、评估、报告与解释
│   ├── knowledge/   知识快照校验、查询、规范化导出与 OHPM 证据投影
│   └── evaluation/  评测预测与指标计算
├── apps/
│   ├── cli/         命令行入口（scan / api-rules / explain / assess 等）
│   ├── vscode/      VS Code / Cursor 扩展
│   ├── deveco/      DevEco Studio 插件
│   ├── web/         本地报告与知识查看器
│   ├── mcp/         本地 stdio MCP 服务
│   └── evaluate/    评测命令行入口
├── data/
│   ├── rules/       版本化静态规则快照
│   └── knowledge/   候选替代库与来源快照
├── fixtures/
│   └── developer/   按锁文件格式、规则、知识、源码语法等分类的回归样例（非独立准确率基准）
├── tests/           单元、集成、一致性、安全与稳定性测试
├── docs/            PRD、架构、决策、质量门禁、交付说明与证据记录
├── scripts/         文档校验、数据快照与证据校验、打包发布、评测汇总脚本
├── schemas/
│   └── cyclonedx/   运行时 SBOM 的 CycloneDX 1.5 schema
├── site/            VitePress 文档站点
├── spikes/          DevEco 插件与 HarmonyOS 运行时可行性调研（不作为产品代码）
├── .github/
│   ├── actions/     可复用的 arkcompat-scan 复合 Action
│   ├── workflows/   quality / docs / publish 工作流
│   └── ISSUE_TEMPLATE/
├── package.json · pnpm-workspace.yaml · tsconfig.base.json · eslint.config.mjs · vitest.config.mjs
└── AGENTS.md · README.md · ROADMAP.md · CONTRIBUTING.md · LICENSE
```

`dist/`、`coverage/`、`node_modules/` 为构建与生成产物，不在此列出。`fixtures/` 中的样例只用于回归与格式验证，不构成真实项目准确率。当前能力边界、未实现项与验证证据见 [工程交付说明](docs/ENGINEERING-DELIVERY.md) 和 [能力差异矩阵](docs/CAPABILITY-GAP-MATRIX.md)。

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
