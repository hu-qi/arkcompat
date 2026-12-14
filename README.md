# ArkCompat

[![CI](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml/badge.svg)](https://github.com/hu-qi/arkcompat/actions/workflows/quality.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

ArkCompat 是一个本地运行的 HarmonyOS 迁移检查工具。它列出项目依赖，按目标运行环境检查 Node.js 和浏览器 API，标出需要复查的文件和行号。

把 TypeScript 代码迁到 ArkTS，哪些地方还在用 Node.js 读文件？以仓库里的[示例项目](fixtures/developer/source-api)为例，针对 HarmonyOS 6.0.0、API 20 检查，能找到两处。

| 位置 | 源码调用 | 静态检查结果 |
| --- | --- | --- |
| [imports.ts:7](fixtures/developer/source-api/src/imports.ts#L7) | `fs.readFileSync(…)` | `incompatible` · 命中 `node:fs` 规则 |
| [imports.ts:8](fixtures/developer/source-api/src/imports.ts#L8) | `read(…)` | `incompatible` · 命中 `node:fs/promises` 规则 |
| [imports.ts:9](fixtures/developer/source-api/src/imports.ts#L9) | `client?.get?.(…)` | `unknown` · 没有匹配的规则 |
| [loader.cjs:3](fixtures/developer/source-api/src/loader.cjs#L3) | `makePath(…)` | `unknown` · 没有匹配的规则 |

第 8 行的 `read` 是 `readFile` 的[导入别名](fixtures/developer/source-api/src/imports.ts#L2)。搜 `fs.` 会漏掉它。第 10 行也有一个 `read()`，但它调用的是函数参数，所以没算进去。

## 复现这次检查

需要 Node.js 22.13+（22.x）或 24.x，以及 pnpm 10.34.9。下面的命令只安装 ArkCompat 自身的依赖。扫描时不会安装被扫项目的依赖，也不会运行它的脚本。

```sh
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
```

在仓库根目录运行 `api-rules`，指定[规则文件](data/rules/harmonyos-6.0-api20-rules.json)和目标环境。

```sh
node apps/cli/dist/index.js api-rules fixtures/developer/source-api \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules data/rules/harmonyos-6.0-api20-rules.json
```

上表摘自输出的 JSON。查看 `results` 里的 `ruleId` 和 `recommendedAction`，可以找到判定依据和改写建议。比如第 7 行命中 `arkts.node-fs-builtin`，规则建议从 `@kit.CoreFileKit` 查找对应的文件操作。改写后仍需在目标 SDK 和设备上验证。

遇到 **`unknown`**，先看 `reason`。上表后两项是 `no-exact-rule`，需要自行核实。试着去掉 `--api-level 20` 再跑一次，4 项都会返回 `unknown`，原因是 `missing-api-level`。ArkCompat 不会从系统版本推算 API Level。

## 扫描自己的项目

把上面命令里的 `fixtures/developer/source-api` 换成项目目录，就能检查自己的代码。目标是 ArkWeb 时，把 `--runtime` 改成 `arkweb`。这份规则文件只覆盖 ArkTS 和 ArkWeb 的部分 API。

如果想先盘点依赖和调用位置，用 `scan`。例如，项目和 ArkCompat 在同一级目录时，可以这样生成一份 Markdown 报告。

```sh
node apps/cli/dist/index.js scan ../my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown > report.md
```

`scan` 默认不加载规则或替代库数据，所以清单里的兼容性状态都是 `unknown`。退出码 `0` 表示报告生成成功。致命错误返回 `1`，诊断写入 stderr，stdout 为空。

- **在浏览器里看报告**　去掉 `--format markdown`，把输出保存为 `report.json`。运行 `pnpm web`，在 [本地查看器](http://127.0.0.1:4318) 中打开文件。报告留在浏览器里。[查看器说明](docs/LOCAL-REPORT-VIEWER.md)
- **在编辑器里定位调用**　从 [Releases](https://github.com/hu-qi/arkcompat/releases) 下载 VSIX 或插件 ZIP，按 [VS Code / Cursor](docs/LOCAL-VSCODE.md) 或 [DevEco Studio](docs/DEVECO-FEASIBILITY.md) 的说明安装。
- **接入自动化**　[GitHub Actions](docs/LOCAL-CI-ACTION.md) 可保存扫描报告。其他工具可读取 [JSON 或 SARIF](docs/REPORT-FORMATS.md)，也可以通过 [MCP](docs/LOCAL-MCP.md) 查询。

<details>
<summary>其他 CLI 命令与下载方式</summary>

只用命令行可以下载 [便携 CLI](https://github.com/hu-qi/arkcompat/releases)，解压后在包目录运行 `node dist/index.js --help`。需要自备 Node.js。上面的示例项目和规则文件请从源码仓库获取。

- `explain` 按报告中的 `--finding-id` 查看单条记录的依据。请沿用扫描时的项目目录和目标参数。
- `assess` 将依赖清单、可选的 API 规则和知识库数据汇总成 JSON 或 Markdown。
- `ohpm-evidence` 整理 [OHPM 发布记录](docs/OHPM-RELEASE-EVIDENCE.md)，`knowledge-export` 校验并导出知识库快照。

</details>

## 扫描范围

**依赖**　支持 [npm v2/v3](docs/NPM-LOCKFILES.md)、[pnpm v9](docs/PNPM-LOCKFILES.md)、[Yarn Classic v1](docs/YARN-LOCKFILES.md) 和 [Yarn Berry v8](docs/YARN-BERRY-LOCKFILES.md) 格式的锁文件。扫描 HarmonyOS 工程时可以直接指定含 [`oh-package.json5`](docs/OHPM-MANIFESTS.md) 的模块目录。若同一目录还有 `package.json`，优先读取后者。

**源码**　扫描 JavaScript、TypeScript、JSX 和 TSX 的导入与调用。对 `.ets` 只做部分语法分析，无法代替 ArkTS 类型检查或 SDK 编译。具体限制见[源码分析说明](docs/SOURCE-API-INVENTORY.md)和[静态规则说明](docs/LOCAL-API-RULES.md)。

**替代库**　当前[预览版](https://github.com/hu-qi/arkcompat/releases)的[知识库](docs/KNOWLEDGE-SEMANTICS.md)只收录候选关系。即使 OHPM 上有同名包，也要核对版本、接口和目标运行环境。

## 参与开发

反馈误报或漏报时，请附上最小代码片段、目标运行时、系统版本、API Level，以及预期和实际结果。提交前请移除私有代码、令牌和私有仓库地址。修改后运行 `pnpm check`。

[贡献指南](CONTRIBUTING.md) · [架构](docs/ARCHITECTURE.md) · [扫描安全](docs/SCANNER-SECURITY.md) · [路线图](ROADMAP.md)

## 许可证与商标

原创贡献使用 [MIT](LICENSE)，第三方材料保留各自条款。ArkCompat 是独立社区项目。HarmonyOS、DevEco Studio、ArkTS、ArkUI 等商标归各自权利人所有，仅用于说明兼容目标。
