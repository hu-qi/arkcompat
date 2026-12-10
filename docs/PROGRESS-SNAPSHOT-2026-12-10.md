# 进度复核 · 2026-12-10

> 本文用**可复跑的本地门禁**重新测量 `main` 的交付进度，取代 README 中未给出计算口径的“总进度 60%”。
> 复核只证明所列命令在该提交上通过；不外推为准确率、运行时兼容性或正式验收结论。

## 1. 复核基线

| 项 | 值 |
| --- | --- |
| 提交 | `e4ed014e0defc9d33ae744f6dd3c81523a005f54`（`main`，2026-12-07） |
| 工作区状态 | 源码无未提交改动；仅本地未跟踪 `.atomcode/`、`IMPLEMENTATION_PLAN.md` |
| 工具链 | Node `v22.23.4`、pnpm `10.34.9`（与 `package.json` 的 engines/packageManager 一致） |
| 远端 | `origin` 已是最新（无新增提交）；`atomgit`(22 端口拒绝)、`atomgit-https`(需 PAT) 本轮未同步，镜像状态不据此宣称 |

`origin/main` 相对上次交付记录没有新增源码提交：本轮进度的变化来自**重新测量与口径修正**，不是新增功能。

## 2. 门禁结果（本轮全部通过）

| 命令 | 结果 | 关键数字 |
| --- | --- | --- |
| `pnpm check` | ✅ 通过 | 43 个测试文件 / **628 项测试全通过**；覆盖率 行 96.50%、语句 94.64%、函数 98.18%、分支 91.81%；71 个 Markdown 文档完整性检查通过 |
| `pnpm verify:data-snapshots` | ✅ 通过 | 知识快照 `canonicalSha256 bc7b2249…`，**6 条候选记录 / 0 条已审阅映射**；规则快照 `harmonyos-6.0-api20-public-static-v1`，16 条规则 |
| `pnpm verify:engineering-delivery` | ✅ 通过 | `completed 8 / total 8`，16 个证据文件、15 个运行时绑定，`formalAcceptanceClaim: false` |

`pnpm check` 覆盖 `format:check → lint → typecheck → build → test(coverage) → validate-docs`，即 G1 类“构建/静态/单测”门禁在本机全部为绿。

> 注：[工程交付记录](ENGINEERING-DELIVERY.md) 的字节摘要被 `verify:engineering-delivery` 固定在证据收据里，改动该文件会让 3 项证据完整性测试失败。因此本轮**不改写该文件**，2026-12-10 的复跑记录改记于本文，避免为迁就文档而篡改证据钉。

## 3. 进度口径与结果

沿用仓库既有惯例（[工程交付记录](ENGINEERING-DELIVERY.md) 的“八个等权工作包”），把三个**仍未启动、且直接对应原验收硬指标**的工作包并入同一分母，得到 11 个等权包：

| ID | 工作包 | 状态 | 证据 |
| --- | --- | --- | --- |
| E1 | 范围、输入、安装、限制说明 | ✅ 1/1 | 本文与 [工程交付记录](ENGINEERING-DELIVERY.md)、[目标矩阵](TARGET-MATRIX.md) |
| E2 | 确定性依赖/源码扫描 + JSON/Markdown/SARIF | ✅ 1/1 | 628 项测试、负例 fixture、schema 校验 |
| E3 | 目标感知规则、知识导入/查询/导出、评估与解释 | ✅ 1/1 | 评估/知识回归、真实项目 scan→explain→assess、导出与候选拒绝 |
| E4 | CLI / VS Code / Cursor / DevEco / Web / MCP / CI 适配器 | ✅ 1/1 | 7 个表面/宿主的同 fixture 观测，宿主观察日期 2026-11-24 |
| E5 | 本地执行、资源边界、依赖审计与来源 | ✅ 1/1 | 安全/生命周期回归、SBOM/通知/校验和 |
| E6 | 真实项目走查与稳定性复跑 | ✅ 1/1 | Express、Changesets、OHPM/ETS 样例各 3 次扫描 = 9/9 |
| E7 | 独立可用制品、下载完整性与恢复 | ✅ 1/1 | v0.1.1 八文件；两 runner 双构建一致；6/6 拒绝探针 |
| E8 | 复现、维护与源码交接文档 | ✅ 1/1 | runbook、证据收据、`verify:engineering-delivery` |
| G1 | **已验证的真实替代关系目录** | ⛔ 0/1 | 6 条记录全部 `candidate`、`reviewedMappings: 0`；见[数据来源登记](DATA-PROVENANCE-REGISTER.md) |
| G2 | **独立标注的准确率评测（原 ≥80%/100% 指标）** | ⛔ 0/1 | 22 组 developer fixture 仅作回归数据；独立 holdout 与人工裁决未建立（`D-02`/`D-03`） |
| G3 | **正式验收与签字（0/5）** | ⛔ 0/1 | 0/5；PR #119 的验收结论已撤回，见[验收纠正](ACCEPTANCE-CORRECTION.md) |

**总进度 = 8 / 11 = 72.7%（约 73%）**

## 4. 口径敏感性（同一代码、不同分母）

| 口径 | 计算 | 结果 | 适用场景 |
| --- | --- | --- | --- |
| 工程口径（仅 E1–E8） | 8/8 | **100%** | 2026-11-29 负责人定义的“工程交付”是否完成 |
| 交付口径（E1–E8 + G1–G3 等权） | 8/11 | **72.7%** | 本项目**当前采用**的总进度 |
| 原始验收指标口径（A1–A5） | 0/5 | **0%** | 对外宣称准确率达标前必须满足的口径 |

三者都成立，差别只在分母。上一版 README 的 60% 没有公布公式，本轮改为显式公式并保留原始口径不被覆盖。分母从 8 扩到 11 是**收紧**方向（百分比下降），不是抬分。

## 5. 已完成部分的可核验能力

- **依赖图**：npm v2/v3、pnpm v9、Yarn Classic、Berry v8、OHPM modules/lock；npm/pnpm/Yarn 受限 workspace 投影与 `*`/`**`/嵌入通配符发现；标准 semver 声明与实际版本比对。
- **源码清单**：JS/TS 词法符号感知的 import/require/构造/类型引用；部分 `.ets` ArkUI 感知清单（DSL 归因边界显式）。
- **规则与评估**：16 条静态 Api Level 20 规则快照；目标感知评估与确定性解释；候选记录默认排除（`not-reviewed`）。
- **报告**：JSON / Markdown / SARIF，字节级稳定与 schema 回归。
- **入口**：CLI、VS Code、Cursor、DevEco ZIP、Web、MCP、CI action 共 7 个表面在单一冻结 fixture 上语义一致（局部验证，非准确率）。
- **发布**：v0.1.1 八个制品，GitHub 与 AtomGit/GitCode 下载校验一致，两后端双构建逐字节一致。
- **安全**：默认本地、不执行被扫项目包脚本、SBOM/第三方通知/SHA-256 清单。

## 6. 仍为 0 的三项与阻塞条件

1. **G1 真实替代关系**：6 条公开来源候选（axios、crypto-js、dayjs、IAB TCF、sharp、zod）都停在 `candidate`。激活需要独立评审 + HarmonyOS 6.0 API 20 运行时/特性差异证据（`D-06`），这不是代码能自行完成的。
2. **G2 独立准确率**：评测器已实现（五路指标、拒绝无标签扩集、零分母返回 null），但缺少独立标注与冻结 holdout；开发者 fixture 自标注不构成证据（`D-02`/`D-03`）。
3. **G3 正式验收**：0/5。按 `D-02` 确认的协议，签字与裁决需外部角色，本地无法自证。

2026-11-29 负责人决定（见 [DECISIONS](DECISIONS.md)）：这三项**不阻塞“工程交付”**，但也不因此计为通过——所以它们保留在分母里并计 0 分。

## 7. 本复核不主张的内容

- 不主张任何准确率指标达标（≥80% / 100% 均未测）。
- 不主张正式验收通过或已签字。
- 不主张存在已验证的替代关系或已验证知识数据。
- 本地门禁通过 ≠ CI 通过。CI 以 GitHub Actions 为准：上一轮 `main` 运行 [run 47731710207](https://github.com/hu-qi/arkcompat/actions/runs/47731710207)（2026-12-07）为 `success`；本进度修订的 PR [#131](https://github.com/hu-qi/arkcompat/pull/131) [run 48452864332](https://github.com/hu-qi/arkcompat/actions/runs/48452864332) **8/8 job 通过**（含 docs-integrity、data-snapshots、actionlint、两个 release-package 与三个 workspace 组合）。
- 镜像仓库（AtomGit/GitCode）本轮未同步，三远端一致性不在此次结论内。

## 8. 复现

```bash
git fetch origin && git checkout e4ed014
pnpm install --frozen-lockfile --ignore-scripts

pnpm check
pnpm verify:data-snapshots
pnpm verify:engineering-delivery
```

期望输出：`43 passed (43)` / `Tests 628 passed (628)`、`Documentation integrity OK (71 Markdown files checked)`、`reviewedMappings: 0`、`completed: 8 / total: 8`。
