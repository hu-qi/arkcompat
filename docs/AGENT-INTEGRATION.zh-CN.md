# Agent 集成指南（MCP 与 Skills）

[English](AGENT-INTEGRATION.md) · 简体中文

ArkCompat 同时提供本地 **MCP stdio 服务**（`@arkcompat/mcp`）与可移植 **Agent Skill**（[skills/arkcompat-migration/SKILL.md](../skills/arkcompat-migration/SKILL.md)），方便 **Codex**、**Claude Code**、**AtomCode**、**DevEco Code**、**Cursor** 等 AI 编程助手完成 HarmonyOS 迁移分析、替代库检索与闭环验证。

## 1. 安装 Agent Skill

将 `skills/arkcompat-migration` 复制或软链到对应 Agent 的技能目录即可生效：

- **Codex CLI**：`~/.codex/skills/arkcompat-migration`
- **Claude Code**：`~/.claude/skills/arkcompat-migration`（或项目级 `.claude/skills/arkcompat-migration`）
- **通用 `.agents/skills`**：`~/.agents/skills/arkcompat-migration`

安装后，Agent 会自动调用 `compat.assess`、`compat.plan`、`compat.triage`、`compat.catalog` 或 `npx @arkcompat/cli` 执行 **评估 → 规划/分流 → 选型替换 → 改写 → 编译复扫** 的闭环迁移流程。

## 2. 配置 MCP 服务

从源码构建（`pnpm build`）或安装 `@arkcompat/mcp` 后，在 Agent 的 MCP 配置中注册 `arkcompat-mcp`。仅当允许 Agent 扫描工作区源码并读取评估报告时添加 `--allow-report-access`。

### Codex CLI（`~/.codex/config.toml`）

```toml
[mcp_servers.arkcompat]
command = "node"
args = [
  "/path/to/arkcompat/apps/mcp/dist/index.js",
  "--workspace", "/path/to/your-project",
  "--allow-report-access"
]
```

### Claude Code

```sh
claude mcp add arkcompat -- node /path/to/arkcompat/apps/mcp/dist/index.js \
  --workspace /path/to/your-project --allow-report-access
```

### AtomCode / DevEco Code / Cursor（`mcp.json`）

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

## 3. MCP 工具列表

| 工具名 | 用途 | 是否需要 `--allow-report-access` |
| --- | --- | --- |
| `compat.assess` | 使用内置 2,219 条 API 规则、760 条知识记录（758 已核验）、结构化启发式分流（`advisoryTriage`）与 5,311 个 OHPM 注册表索引执行完整评估 | 是 |
| `compat.plan` | 输出精简 P0→P4 优先级迁移清单（`lang: "en" \| "zh-CN"`），区分已验证结论、启发式分流与 `local-internal-module` | 是 |
| `compat.triage` | 按 `tier`（`graph-taint` / `manifest-static` / `namespace-pattern` / `section-scope`）、`category`、`limit` 下钻未人工复核启发式分流结果 | 是 |
| `compat.catalog` | 查询单个包（`package`）或项目依赖（`project`）在 OHPM 与 npm 交叉索引中的候选信息 | 仅传入 `project` 时需要 |
| `compat.scan` | 生成原始依赖与 API 调用清单（状态保持 `unknown`） | 是 |
| `compat.summarize` | 汇总最近一次 `compat.assess` 或 `compat.scan` 的精简摘要 | 是 |
| `compat.explain` | 根据 64 位 `findingId` 回溯最近一次扫描的证据详情 | 是 |
| `compat.query_knowledge` | 按精确 semver 与目标环境查询已加载的知识快照 | 否 |

## 4. 无 MCP 环境下的 CLI 兜底用法

任何具备终端能力的 Agent 均可直接调用已发布的 npm 包（支持 `--lang zh-CN` 输出简体中文报告）：

```sh
npx @arkcompat/cli assess . --runtime arkts --release 6.0.0 --api-level 20 --format markdown --lang zh-CN
npx @arkcompat/cli catalog axios --ohpm-registry data/catalog/ohpm-registry-index.json
```
