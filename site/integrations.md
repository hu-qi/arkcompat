---
title: 集成入口
---

# 集成入口

## AI Agent 集成（MCP 与 Skills）

ArkCompat 提供标准 **MCP stdio 服务**（`@arkcompat/mcp`）与可移植 **Agent Skill**（`skills/arkcompat-migration/SKILL.md`），可直接接入 **Codex**、**Claude Code**、**AtomCode**、**DevEco Code** 与 **Cursor**。

### MCP 工具

| 工具 | 功能 |
| --- | --- |
| `compat.assess` | 使用内置 1,266 条 API 规则、18 条知识记录与 5,311 个 OHPM 注册表索引执行完整迁移评估 |
| `compat.catalog` | 查询单个包或项目依赖在 OHPM 注册表与 npm 交叉索引中的候选信息 |
| `compat.scan` | 生成原始依赖与源码调用清单 |
| `compat.summarize` | 返回最近一次 `compat.assess` 或 `compat.scan` 的精简摘要 |
| `compat.explain` | 根据 64 位 `findingId` 回溯单条证据 |
| `compat.query_knowledge` | 按精确 semver 与目标画像查询知识快照 |

### Codex / Claude Code / AtomCode / DevEco Code 配置示例

```json
{
  "mcpServers": {
    "arkcompat": {
      "command": "node",
      "args": [
        "/path/to/arkcompat/apps/mcp/dist/index.js",
        "--workspace", "/path/to/your-project",
        "--allow-report-access"
      ]
    }
  }
}
```

完整安装与 Codex TOML / Claude CLI / Skill 安装方式见仓库 [AGENT-INTEGRATION.zh-CN.md](https://atomgit.com/huqi/arkcompat/blob/main/docs/AGENT-INTEGRATION.zh-CN.md)。

## 编辑器、Web 与 CI

| 入口 | 使用方式 |
| --- | --- |
| **VS Code / Cursor** | 安装 [v0.2.0 VSIX](https://atomgit.com/huqi/arkcompat/releases/download/v0.2.0/arkcompat-vscode.vsix)，配置 `arkcompat.nodePath` 后执行 `ArkCompat: Scan Local Workspace` |
| **DevEco Studio** | 使用 `pnpm package:deveco` 打包（已验证 macOS arm64 DevEco Studio 26.0.0.865） |
| **本地 Web 查看器** | 解压 [v0.2.0 Web 包](https://atomgit.com/huqi/arkcompat/releases/download/v0.2.0/arkcompat-web.tar.gz)，运行 `node server.mjs` 并访问 `http://127.0.0.1:4318` |
| **GitHub Actions** | 使用仓库 `.github/actions/arkcompat-scan` 复合 Action 输出 `report-path` |
