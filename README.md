# ArkCompat

> AI-assisted HarmonyOS dependency and API compatibility analysis toolkit.

**ArkCompat** 是面向前端与跨端开发者的 HarmonyOS 三方库兼容性扫描与适配工具链。扫描 NPM/OHPM 依赖及 JS/TS 源码 API 调用，识别与目标 HarmonyOS 环境相关的风险，推荐有证据支持的替代库，并输出可追溯的迁移报告。

- **策略**：TypeScript First；确定性规则 + 版本化知识库 + 可选 AI 辅助分析。
- **目标形态**：CLI / VS Code-Cursor / DevEco Studio / Web / MCP / CI/CD，共享同一扫描引擎。
- **工程交付核验日期**：2026-12-10（本地门禁复跑，基线 `e4ed014`）。
- **当前进度：总进度 72.7%（8/11 等权工作包）；工程口径 8/8（100%）；正式验收 0%（0/5）**。功能实现、工程验证、制品与使用文档已完成；[口径、证据与敏感性分析](docs/PROGRESS-SNAPSHOT-2026-12-10.md) · [完成清单](docs/ENGINEERING-DELIVERY.md)。已验证替代关系目录、独立准确率评测与验收签字三项仍为 0 分、保留在分母内；它们不计入“工程交付”完成条件，但也**不代表已通过**。
- **验证口径**：完整回归 **628/628**；三真实项目 **9/9** 次重复扫描稳定；既有单 fixture 入口/宿主一致性 **7/7**；两发布后端各 **8/8** 文件下载校验通过。宿主观察日期为 2026-11-24，应用/核心/适配器源码与该发布逐项绑定一致。
- **发布代码基线**：`f3c57e0e5f19832a9acf8111669f21377f9af46b`（PR #125 合并提交）；发布时 GitHub、AtomGit、GitCode 的 main/tag 已读回一致。[发布主干 CI](https://github.com/hu-qi/arkcompat/actions/runs/45311509077) **7/7 通过**，本地 **608/608 测试**通过。不同形态的 8 个发布文件双构建一致，两个发布后端的下载与 CLI/Web smoke 通过。见[发布说明](docs/RELEASE-0.1.1.md)与[验证证据](docs/evidence/release-0.1.1-2026-11-24/index.md)。

当前工程交付以 [E1–E8 完成清单](docs/ENGINEERING-DELIVERY.md) 为准；[项目总控 TODO](docs/PROJECT-MASTER-TODO.md) 保留维护索引和原验收计划。项目负责人于 2026-11-29 明确：实现完成、工程验证通过即可作为完整交付物，正式验收不再阻塞交付。原 A1–A8 的 25% 属于旧验收混合口径，不再作为当前工程进度。

已具备：npm、pnpm 和 Yarn 锁文件的部分依赖图、受限 [npm](docs/NPM-WORKSPACES.md)、[pnpm](docs/PNPM-WORKSPACES.md) 与 [Yarn](docs/YARN-WORKSPACES.md) workspace 清单和作用域投影、JS/TS 与部分 ETS 导入/调用清单、JSON/Markdown/SARIF 报告、[本地静态 API 规则评估](docs/LOCAL-API-RULES.md)、[知识库快照导出](docs/KNOWLEDGE-SEMANTICS.md#cli-export)，以及本地 Web、MCP、VS Code、DevEco 和 CI 入口。DevEco 已在 26.0.0.865（macOS arm64）完成本地磁盘安装、加载、报告一致性和编辑器导航验证，采用已验证的磁盘安装路线；市场上架、签名与自动更新属于后续扩展。Web 与 MCP 可按操作者显式选择的离线快照查询带排除原因和来源的元数据，但不会据此生成替代建议。默认扫描的兼容状态仍为 `unknown`；默认知识库样例为合成数据，公开来源候选快照尚不构成已验证替代关系。当前交付包括候选知识数据与可运行的评估/查询工具，不包含已验证的真实替代关系目录；公开市场分发、其他宿主/设备及独立准确率评测属于后续扩展。工程验证范围、复现与维护见[工程交付记录](docs/ENGINEERING-DELIVERY.md)。

> 这里的“已验证”只指所列工程任务与 CI 通过，不代表准确率验收、运行时支持或发布批准；开发者 fixture、模型评审和本地制品不构成正式验收。

2026-11-13 完成证据复核发现 PR #119 的正式验收结论不成立：作者 fixture 不是独立 holdout，入口投影不是宿主实测，生成的签字不能代表实际评审。该结论已撤回，详见 [验收纠正记录](docs/ACCEPTANCE-CORRECTION.md)。用户的全部授权继续有效；该历史撤回不变，后续正式评分独立记录，不计入当前工程交付条件。

## 进度快照

**百分比口径**：沿用[工程交付记录](docs/ENGINEERING-DELIVERY.md) 的等权工作包惯例，把 E1–E8 八个工程包与三个仍未启动的验收关键包（G1 已验证替代关系目录、G2 独立准确率评测、G3 正式验收签字）并为 **11 个等权包**：工程口径 **8/8（100%）**，含验收关键包的总进度 **8/11（72.7%）**。上一版未公布公式的“总进度 60%”已由[2026-12-10 进度复核](docs/PROGRESS-SNAPSHOT-2026-12-10.md) 取代；原始 A1–A5 指标口径仍为 **0/5（0%）**，不冒称通过。

以下为可追溯的工程证据；历史发布、局部入口验证和当前工程工作包分别计数：

| 核对项 | 已验证进度 | 证据与剩余边界 |
| --- | --- | --- |
| 本地工程交付回归 | **100%（628/628 项测试）** | 43 个测试文件；证据校验负例、功能/安全/报告/入口回归及格式、类型、构建检查通过；[证据](docs/evidence/engineering-delivery-2026-11-29/verification.json) |
| 三真实项目复跑 | **100%（9/9 次稳定扫描）** | 固定提交 Express、Changesets、OHPM/ETS 样例，各三次扫描并完成 explain/assess；[完整分母与资源观察](docs/evidence/engineering-delivery-2026-11-29/real-projects.json) |
| 发布时合并前 PR CI | **100%（7/7 job）** | PR #125 最终 head `8c1dc55`，run 45311232848；41 文件 / 608 项测试及文档/打包检查通过 |
| 本轮入口一致性 | **100%（7/7 个独立入口/宿主）** | CLI、MCP、Web、VS Code、Cursor、CI action 与 DevEco 发布 ZIP 实测匹配同一 fixture 的 4 条 finding；这是局部语义验证 |
| 合并后主干 CI | **100%（7/7 job）** | 发布提交 `f3c57e0`，run 45311509077 全部通过 |
| 修复发布 | **100%（1/1 次新补丁发布）** | v0.1.1 已发布至 GitHub 与 AtomGit/GitCode；8 个文件下载校验通过，v0.1.0 保留为历史证据 |
| 数据门禁 PR CI | **100%（8/8 job）** | PR #127 head `91fe7b6`，run 45619127963；42 文件 / 620 项测试及快照篡改/恢复探针通过 |
| 离线规则/知识门禁 | **100%（2/2 个自带快照）** | 固定原始/规范化哈希、来源字段与候选状态；CI 篡改拒绝和恢复探针通过；不代表来源真实性或正式指标 |
| 发布制品必需门禁 | **100%（2/2 个 runner；6/6 个拒绝探针）** | Linux/macOS 各自双构建一致；损坏、缺失及意外制品被拒绝，恢复后 CLI/Web smoke 通过；[证据与范围](docs/RELEASE-INTEGRITY-GATE.md)，不代表全部宿主验收 |

入口分母将 VS Code 和 Cursor 分开计数；它们共用 VSIX。一致性只覆盖一个冻结 fixture，不代表准确率或完整生命周期验收。VS Code/Cursor 已实测安装、扫描与卸载；DevEco 发布 ZIP 经用户原生安装，已验证加载、扫描、定位、错误恢复、重启加载和隔离目录移除，未宣称原生 UI 卸载。见[宿主与发布证据](docs/evidence/release-0.1.1-2026-11-24/index.md)。

以下里程碑表保留原正式验收计划与其未闭环状态，不作为 E1–E8 工程完成度的分母。

| 里程碑            | 计划时间           | 状态                                                                                           |
| ----------------- | ------------------ | ---------------------------------------------------------------------------------------------- |
| M0 · 章程与可行性 | 2026-11-02 ~ 11-06 | ✅ Issue #1 已结项；后续验收范围、独立角色和发布决定继续由 #3–#8、#11 跟踪                     |
| M1 · 确定性扫描   | 2026-11-07 ~ 11-16 | ▶ 部分实现（依赖图 / AST import / CLI 切片已验证，未过出口门禁）                               |
| M2 · 知识库与评估 | 2026-11-17 ~ 11-27 | ▶ 部分实现（知识契约、离线查询与 Web/MCP 显式入口已验证，真实数据、独立评估和入库审批未闭环）  |
| M3 · 建议与报告   | 2026-11-28 ~ 12-06 | ▶ 部分实现（三种报告、确定性解释与本地样例已验证，真实规则/知识和 Beta 未闭环）                |
| M4 · 多形态入口   | 2026-12-07 ~ 12-14 | ▶ 部分实现（本轮 7/7 入口/宿主局部一致性通过；完整产品/真实项目验收未闭环） |
| M5 · 发布候选     | 2026-12-15 ~ 12-19 | ▶ 工程准备已开展（安全边界、供应链审计、SBOM/通知/哈希已交付；独立评测、运行时/性能与最终裁定待完成） |
| M6 · 正式验收     | 2026-12-18         | ◻ 未通过（正式验收 0/5；工程预览补丁及下载验证已交付；accepted SHA、独立验收与最终签字未闭环） |

## Local development

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm --silent scan fixtures/developer/inventory --runtime arkts --release 6.0.0
```

Node 22.13+（22 系列）或 Node 24，pnpm 10.34.9。便携 CLI 和 VSIX **不内嵌 Node 可执行文件**（仅打包 JavaScript 依赖），目标机器必须提供上述 Node；DevEco 插件也不携带 Node，它用 IDE 自带的 `tools/node/bin/node` 执行随插件打包的 JavaScript CLI。实现范围、报告语义与限制见 [扫描原型说明](docs/SCANNER-SLICE.md)。

## Project documentation

- [进度复核 · 2026-12-10 — 门禁结果、8/11 口径与敏感性](docs/PROGRESS-SNAPSHOT-2026-12-10.md)
- [工程交付完成清单、验证证据与维护手册](docs/ENGINEERING-DELIVERY.md)
- [v0.1.0 发布验证 — 制品、重建、功能、安全、性能与入口结果](docs/RELEASE-0.1.0-VERIFICATION.md)
- [v0.1.0 后续事项 — 本轮工程、后续工程与外部验收](docs/RELEASE-0.1.0-FOLLOWUPS.md)
- [项目总控 TODO — 里程碑和 Issue 总览快照](docs/PROJECT-MASTER-TODO.md)
- [项目完成 TODO — 按 T1–T9 勾选执行顺序、证据和 Issue 关闭条件](docs/PROJECT-TODO.md)
- [项目执行台账 — 原子任务、命令、证据、责任与 Issue 关闭条件](docs/PROJECT-EXECUTION-LEDGER.md)
- [验收与发布签字包 — S-01–S-10 人工决定、冻结记录和签字表](docs/ACCEPTANCE-SIGNOFF-PACKAGE.md)
- [项目完成行动清单 — 按 Issue 查看关闭路线](docs/PROJECT-COMPLETION-ACTIONS.md)
- [项目完成计划 — A–E 阶段、依赖、排期与证据目录](docs/PROJECT-COMPLETION-PLAN.md)
- [交付状态 — 工程证据、未完成门禁与发布状态](docs/DELIVERY-STATUS.md)
- [供应链审计 — 依赖、许可证、SBOM、通知、制品哈希和发布边界](docs/SUPPLY-CHAIN-AUDIT.md)
- [ROADMAP — milestones, dates, exit gates](ROADMAP.md)
- [PRD — scope and user journeys](docs/PRD.md)
- [Architecture — shared engine and adapters](docs/ARCHITECTURE.md)
- [Monorepo target structure](docs/REPOSITORY-STRUCTURE.md)
- [Acceptance & quality gates](docs/QUALITY-GATES.md)
- [CI strategy — Actions, gh CLI and staged quality gates](docs/CI-STRATEGY.md)
- [Engineering execution plan](docs/ENGINEERING-PLAN.md)
- [Open decisions / Huawei expert questions](docs/DECISIONS.md)
- [Previous prototype reuse audit](docs/LEGACY-AUDIT.md)
- [Contributing](CONTRIBUTING.md) · [Agent instructions](AGENTS.md)

## Non-negotiable design rules

- No "compatible" claim based only on package name or static presence in OHPM.
- Findings include target profile, rules/data versions and evidence; uncertainty is visible.
- AI advice is not verified code execution; external source uploads require consent.
- Test claims use independent labeled cases, not only fixtures written alongside implementation.
- DevEco plugin feasibility must be validated; don't assume VS Code plugin APIs are compatible.

## Related work

[Legacy prototype PR #2](https://github.com/hu-qi/ohpm-npm-compat-assistant/pull/2) is a candidate for independently reviewed reuse, **not** an imported implementation.

**License:** [MIT](LICENSE) for original ArkCompat contributions. Third-party material retains its own terms.

**Trademark / affiliation:** Independent community project; not an official or certified Huawei product.
