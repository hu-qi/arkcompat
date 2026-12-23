# ArkCompat 文档导航

以下按用途分类整理仓库内的核心文档，方便开发者、贡献者与 AI Agent 快速定位。

## 1. 快速上手与多端集成
- [CLI npm 使用指南](CLI-NPM.md) · [MCP npm 使用指南](MCP-NPM.md)
- [Agent 集成指南（中文）](AGENT-INTEGRATION.zh-CN.md) · [Agent Integration Guide (EN)](AGENT-INTEGRATION.md)
- [本地 MCP 服务说明](LOCAL-MCP.md) · [VS Code / Cursor 扩展](LOCAL-VSCODE.md) · [DevEco Studio 插件](DEVECO-FEASIBILITY.md)
- [本地 Web 报告查看器](LOCAL-REPORT-VIEWER.md) · [GitHub Actions CI 集成](LOCAL-CI-ACTION.md)

## 2. 核心设计、安全与契约
- [PRD 产品需求](PRD.md) · [系统架构](ARCHITECTURE.md) · [技术决策记录](DECISIONS.md)
- [报告格式规范](REPORT-FORMATS.md) · [扫描安全边界](SCANNER-SECURITY.md) · [质量门禁](QUALITY-GATES.md)
- [能力差异矩阵](CAPABILITY-GAP-MATRIX.md) · [目标运行时矩阵](TARGET-MATRIX.md)

## 3. 依赖解析、规则与知识库
- **锁文件支持**：[npm](NPM-LOCKFILES.md) · [npm Workspaces](NPM-WORKSPACES.md) · [pnpm](PNPM-LOCKFILES.md) · [pnpm Workspaces](PNPM-WORKSPACES.md) · [Yarn Classic](YARN-LOCKFILES.md) · [Yarn Berry](YARN-BERRY-LOCKFILES.md) · [OHPM 锁文件](OHPM-LOCKFILES.md) · [OHPM 清单](OHPM-MANIFESTS.md)
- **源码与规则**：[源码 API 清单](SOURCE-API-INVENTORY.md) · [本地静态规则](LOCAL-API-RULES.md) · [API 版本选型与迁移指南](API-VERSION-GUIDE.md)
- **知识库与数据流水线**：[知识库语义](KNOWLEDGE-SEMANTICS.md) · [知识库扩充指南](KNOWLEDGE-EXPANSION-GUIDE.md) · [数据流水线](DATA-PIPELINE.md) · [数据来源登记](DATA-PROVENANCE-REGISTER.md)

## 4. 实测评估与测试方法论
- [真实项目迁移与评估（v3）](REAL-PROJECTS-V3-EVAL-2026-12-22.md) · [真实开源项目扫描报告](REAL-WORLD-SCAN-REPORT-2026-12-19.md)
- [OHPM/npm 目录索引报告](CATALOG-REPORT-2026-12-19.md) · [Axios 迁移专项报告](AXIOS-MIGRATION-REPORT.md)
- [基准评测结果 v1](BENCHMARK-RESULTS.md) · [基准评测结果 v2](BENCHMARK-RESULTS-V2.md) · [系统测试方法论](TESTING-METHODOLOGY.md)

## 5. 工程交付与历史归档
- [工程交付说明](ENGINEERING-DELIVERY.md) · [交付状态台账](DELIVERY-STATUS.md) · [v0.1.1 发布说明](RELEASE-0.1.1.md)
- 原始证据清单与实验记录归档于 [`docs/evidence/`](evidence)。
