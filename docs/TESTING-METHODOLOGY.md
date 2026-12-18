# 系统测试方法论与回归矩阵

> 更新日期：2026-12-19 · 关联问题：[Issue #163](https://github.com/hu-qi/arkcompat/issues/163)
>
> 本文说明 ArkCompat 如何组织自动化回归测试、负例验证与指标口径，并严格区分**工程回归测试**与**独立验收基准**。

## 1. 测试分层原则（黑白盒结合）

1. **白盒单元测试**：针对 `@arkcompat/core`、`@arkcompat/knowledge`、`@arkcompat/evaluation` 的解析器、作用域归因、规则匹配、汇总逻辑与安全边界编写确定性单测。
2. **黑盒 CLI / 集成测试**：通过子进程调用打包后的 `apps/cli/dist/index.js`、`apps/mcp`、`apps/web`、`.github/actions/arkcompat-scan`，验证真实 stdin/stdout/stderr、退出码与参数拒绝行为。
3. **负例与误报排除**：每个关键能力必须包含负例（注释代码、同名局部变量/参数、非法路径、符号链接、超限文件、畸形 JSON、过期或未审阅知识记录、缺少 `--api-level` 等）。
4. **独立验收隔离**：仓库 `fixtures/developer/` 仅用于防止功能回退，**不构成**真实世界准确率证明。所有对外指标必须同时披露分母、误报（FP）、漏报（FN）与 `unknown` 覆盖率。

## 2. 回归测试矩阵

| 维度 | 覆盖内容 | 代表测试文件 |
| --- | --- | --- |
| 依赖声明与锁文件 | npm v2/v3、pnpm v9、Yarn Classic/Berry、OHPM v3、Workspace、Semver 声明/锁定不一致 | `tests/npm-lock.test.ts`、`tests/pnpm-lock.test.ts`、`tests/yarn-lock.test.ts`、`tests/yarn-berry.test.ts`、`tests/ohpm-lock.test.ts`、`tests/registry-range.test.ts` |
| 源码 AST 与误报排除 | 导入别名、CJS `require`、可选链、数组/常量间接调用、参数同名遮蔽、`.ets` 部分分析边界 | `tests/source-api.test.ts`、`tests/const-alias.test.ts`、`tests/awaited-import.test.ts` |
| 规则匹配与跨 API 版本 | API 20 / API 26 / 低于下限 API 19 / `maxApiLevel` 上限 / 缺失 `apiLevel` / `arkts` 与 `arkweb` 隔离 | `tests/api-rules.test.ts`、`tests/api-version-matrix.test.ts` |
| 知识库与证据约束 | Schema 校验、规范化导出、过期/未审阅拒绝、OHPM 抓取校验、摘要完整性防篡改 | `tests/knowledge-semantics.test.ts`、`tests/data-snapshots.test.ts`、`tests/ohpm-evidence.test.ts` |
| 报告格式与可读摘要 | JSON / Markdown / SARIF 字节稳定、HTML/控制字符转义、SARIF 相对路径安全、离线 `summarize` | `tests/reports.test.ts`、`tests/report-stability.test.ts`、`tests/summary.test.ts` |
| 安全与供应链 | 禁止执行生命周期脚本、符号链接/路径穿越拒绝、SBOM 与第三方通知一致性 | `tests/security-matrix.test.ts`、`tests/runtime-sbom.test.ts` |
| 多端与发布一致性 | CLI / Web / MCP / VS Code / DevEco / CI Action 适配器与发布包校验 | `tests/mcp.test.ts`、`tests/web-viewer.test.ts`、`tests/vscode-adapter.test.ts`、`tests/deveco-adapter.test.ts`、`tests/ci-action.test.ts`、`tests/release-packaging.test.ts` |

## 3. 参数边界与异常值测试清单

在新增扫描规则、CLI 参数或知识库字段时，至少覆盖以下用例：

- **空输入**：空项目、无依赖、无源码、零规则、零知识库记录。
- **缺失必填/关键上下文**：缺少 `--runtime`、`--release`、`--api-level`、`--as-of`；参数重复或非法值（如 `--format html`、`--api-level -1`）。
- **版本边界**：`minApiLevel - 1`、`minApiLevel`、`maxApiLevel`、`maxApiLevel + 1`、`releaseRange` 边界版本。
- **输入安全**：包含 `../`、绝对路径、URL scheme、符号链接、控制字符、HTML/Markdown 注入字符的报告与路径。
- **状态诚实性**：无规则时全部 API 为 `unknown`（`no-rules-snapshot`）；仅命中 `candidate` 记录时不得归类为 `recommended-substitute`；无同名 OHPM 包不得直接推断为无替代。

## 4. 跨平台与 CI 门禁

权威 CI 状态见 [`.github/workflows/quality.yml`](../.github/workflows/quality.yml)：

- `docs-integrity`：Markdown 链接与工程交付收据完整性校验。
- `actionlint`：GitHub Actions 工作流静态检查。
- `workspace` 矩阵：`ubuntu-24.04`（Node 22 / Node 24）与 `macos-15`（Node 24）全量执行 `pnpm check`。
- `data-snapshots`：快照摘要校验与漂移拒绝/恢复演练。
- `release-package` 矩阵：`ubuntu-24.04` 与 `macos-15` 双构建字节一致性与损坏拒绝演练。
- **待补充项**：Windows 原生宿主全量冒烟测试目前仍为待验证状态，不对外宣称已完成。

## 5. 本地复现命令

```sh
# 全量格式、Lint、类型检查、构建、单元测试（含覆盖率）及文档链接检查
pnpm check

# 仅验证数据快照摘要完整性
pnpm verify:data-snapshots

# 验证工程交付证据收据完整性
pnpm verify:engineering-delivery

# 运行 API 跨版本矩阵回归测试
pnpm vitest run tests/api-version-matrix.test.ts
```

## 6. 自定义规则与知识库扩充流程

1. 按 `packages/contracts/api-rules.schema.json` 或 `packages/contracts/knowledge.schema.json` 编写 JSON 记录，确保每条记录附带可核查的 `source` / `provenance`（URL、许可、版本号、抓取时间）。
2. 新采集但未人工复核及运行验证的映射，必须标记 `review.state: "candidate"`；引擎默认将其排除在 `recommended-substitute` 之外并保留原因记录。
3. 使用以下命令本地校验并导出规范化快照：

```sh
node apps/cli/dist/index.js knowledge-export <your-knowledge.json>
node apps/cli/dist/index.js assess <project> \
  --runtime arkts --release 7.0.0 --api-level 26 \
  --rules <your-rules.json> \
  --knowledge <your-knowledge.json> \
  --as-of 2026-12-19T00:00:00Z \
  --format summary
```

4. 为每条新增规则或映射补充至少 1 个正例和 1 个负例（如注释/同名变量/版本不匹配），并通过 `pnpm check`。
