---
title: 架构
---

# 架构

一句话：**一个 TypeScript 编写的确定性扫描引擎，多形态入口只做参数解析与序列化**。任何客户端都不得自己实现兼容性判断。

## 数据流

```mermaid
flowchart TD
  A[Manifest / lockfile / 源码] --> B[依赖解析器]
  A --> C[AST 与符号分析器]
  B --> D[归一化证据图]
  C --> D
  E[版本化规则与 API 矩阵] --> F[分类引擎]
  G[知识库映射] --> F
  D --> F
  F --> H[版本化 findings 与报告 schema]
  H --> I[CLI / CI]
  H --> J[VS Code / Cursor]
  H --> K[DevEco 适配器]
  H --> L[Web / MCP]
```

## 功能边界

1. **依赖分析**：manifest 与锁文件适配器，处理 workspace 图、别名、peer / optional、解析后的版本。锁文件无法解析时不得声称传递闭包完整。
2. **源码分析**：JS/TS 解析与必要的符号解析，统计 import 与 API 调用；动态模式显式标为未知。ETS 通过受限适配处理，不假设 TS 解析器能完整理解 ArkTS。
3. **环境画像**：运行时、设备形态、HarmonyOS 版本/API Level、系统能力与权限、目标构建模式。
4. **规则引擎**：稳定的 `ruleId`、适用性谓词、严重度与证据；确定性优先级，规则可版本化、可复现。
5. **知识库**：源与目标包标识、精确/semver 区间、映射类型、覆盖的功能、状态、证据链接、最后核验日期、来源许可与评审人。
6. **验证适配器**：可选的编译/测试/运行时证据，带工具链与设备/SDK 元数据。「无法验证」不等于「兼容」。
7. **报告契约**：JSON 为事实源，SARIF 供 IDE 与 CI，Markdown 供人读；schema 版本与包版本独立演进。
8. **AI 建议**：检索受限的解释与迁移建议，外发可选且需同意，不得伪造替代引用，也不得把建议升级为已验证。

## 代码组织

| 路径 | 职责 |
| --- | --- |
| `packages/contracts` | 公共类型与 JSON Schema，报告 schema 0.12.0 |
| `packages/core` | 唯一扫描引擎：依赖/源码解析、清单生成、分类 |
| `packages/knowledge` | 知识库元数据的校验、保守匹配与导出 |
| `packages/evaluation` | 描述性评估，只输出计数，不给验收结论 |
| `apps/cli` | 参数解析与序列化 |
| `apps/web` `apps/mcp` `apps/vscode` `apps/deveco` | 各形态适配器，复用同一引擎 |
| `data/rules` `data/knowledge` | 版本化规则与候选知识数据 |
| `schemas` `fixtures/developer` | 契约与开发者 fixture |

## 报告 schema

- 报告 schema 为实验性的 `0.12.0`，与包版本无关；Web 查看器会诊断不支持的 schema 版本。
- 成功报告不含时间戳与绝对项目根路径，保证同样的输入产出同样的字节。
- finding 的标识由内容决定，便于 explain 与跨入口对齐；它不是跨编辑稳定的永久 ID。

仓库中的[架构文档](https://github.com/hu-qi/arkcompat/blob/main/docs/ARCHITECTURE.md)记录了完整决策与契约草稿。
