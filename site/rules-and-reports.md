---
title: 规则、知识库与报告
---

# 规则、知识库与报告

三层数据各有独立契约，混用会把「观察到什么」和「据此断言什么」搅在一起。

## 规则（rules）

规则是静态判定：给定源码观测与目标画像，输出 `rule-static` 层级的建议。

- 规则由调用方显式提供，通过 `api-rules --rules <snapshot.json>` 或 `assess --rules` 加载。
- 支持 `0.1.0` 精确快照与 `0.2.0` 版本区间快照。
- 默认 `scan` **不加载**规则，因此默认结论是 `unknown`。
- 仓库自带一份公开文档依据的 API 20 规则集，覆盖 Node 内置模块与 Web/Node 宿主全局在 `arkts` / `arkweb` 下的边界：`data/rules/harmonyos-6.0-api20-rules.json`。

规则产生的结论是建议性的：`potential-risk` 不等于运行时不兼容，`unknown` 也不等于可疑。

## 知识库（knowledge）

知识库记录「A 包在目标环境里是否可由 B 包承担」这类映射，字段包含源/目标标识、版本区间、映射类型、覆盖功能、状态、证据链接、最后核验日期、来源许可与评审人。

- 当前快照含 **6 条候选记录**，状态为候选，**没有任何经独立评审的已验证映射**。
- 工具据此只做保守匹配与排除原因说明，不据此生成迁移建议。
- `knowledge-export` 校验 schema 与语义后导出规范化 JSON。
- MCP 与 Web 查看器只能查询操作者在启动时显式指定的一个快照，未指定时返回不可用。

## 报告（reports）

| 格式 | 用途 |
| --- | --- |
| JSON | 唯一事实源，schema `0.12.0`（实验性） |
| Markdown | 人读的摘要与明细 |
| SARIF | IDE 与 CI 消费 |

同一次扫描的三种格式结论完全一致，格式转换不增加规则、不改变状态、不执行任何代码。

报告包含：目标画像、schema 与扫描器版本、原始计数、finding 的稳定标识、规则与数据版本、位置、证据与限制。成功报告不含时间戳与绝对项目根路径，因此同一输入可以逐字节比对。

## 证据层级

| 层级 | 含义 |
| --- | --- |
| `rule-static` | 静态规则推演，未构建、未运行 |
| `build-verified` | 有过构建验证，带工具链信息 |
| `runtime-verified` | 在真实设备/环境运行验证过 |

当前默认扫描只产出第一层，后两层需要额外的验证适配器与真实环境，不在默认流程内。

详见[本地静态 API 规则](https://github.com/hu-qi/arkcompat/blob/main/docs/LOCAL-API-RULES.md)、[知识库语义](https://github.com/hu-qi/arkcompat/blob/main/docs/KNOWLEDGE-SEMANTICS.md)与[报告格式](https://github.com/hu-qi/arkcompat/blob/main/docs/REPORT-FORMATS.md)。
