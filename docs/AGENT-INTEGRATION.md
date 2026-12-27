# Agent Integration Guide (MCP & Skills)

English · [简体中文](AGENT-INTEGRATION.zh-CN.md)

ArkCompat ships both a local **MCP stdio server** (`@arkcompat/mcp`) and a portable **Agent Skill** ([skills/arkcompat-migration/SKILL.md](../skills/arkcompat-migration/SKILL.md)) so AI coding agents (**Codex**, **Claude Code**, **AtomCode**, **DevEco Code**, **Cursor**) can analyze, plan, and verify HarmonyOS migrations end-to-end.

## 1. Install the Agent Skill

Copy or symlink `skills/arkcompat-migration` into your agent's skill directory:

- **Codex CLI**: `~/.codex/skills/arkcompat-migration`
- **Claude Code**: `~/.claude/skills/arkcompat-migration` (or project `.claude/skills/arkcompat-migration`)
- **Cross-agent (`.agents/skills`)**: `~/.agents/skills/arkcompat-migration`

Once installed, the agent automatically uses `compat.assess`, `compat.plan`, `compat.triage`, `compat.catalog`, and `npx @arkcompat/cli` to run a closed-loop **assess → plan/triage → refactor → build → re-assess** migration workflow.

## 2. Configure the MCP Server

Build or install `@arkcompat/mcp` (from source: `pnpm build`), then register `arkcompat-mcp` in your agent's MCP configuration. Add `--allow-report-access` only when you want the agent to run `compat.scan` / `compat.assess` / project `compat.catalog` on the configured `--workspace`.

### Codex CLI (`~/.codex/config.toml`)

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

### AtomCode / DevEco Code / Cursor (`mcp.json`)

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

## 3. Available MCP Tools

| Tool | Purpose | Requires `--allow-report-access` |
| --- | --- | --- |
| `compat.assess` | Full assessment using bundled 2,219 API rules, 778 knowledge records (776 reviewed), structural `advisoryTriage`, and 5,311 OHPM gap lookup | Yes |
| `compat.plan` | Compact P0→P4 prioritized migration plan (`lang: "en" \| "zh-CN"`) separating verified results, advisory triage, and `local-internal-module` calls | Yes |
| `compat.triage` | Filter unreviewed structural triage (`graph-taint`, `manifest-static`, `namespace-pattern`, `section-scope`) by `tier`, `category`, and `limit` | Yes |
| `compat.catalog` | Look up a single package (`package`) or project dependencies (`project`) in OHPM & npm Top-3000 catalogs | Only when `project` is passed |
| `compat.scan` | Raw dependency and API inventory (`unknown` status) | Yes |
| `compat.summarize` | Executive summary of the latest `compat.assess` or `compat.scan` | Yes |
| `compat.explain` | Trace evidence for a 64-char `findingId` from the latest scan | Yes |
| `compat.query_knowledge` | Exact semver + target profile query against the loaded knowledge snapshot | No |

## 4. CLI Fallback for Agents Without MCP

Any terminal-capable agent can invoke the published npm package directly:

```sh
npx @arkcompat/cli assess . --runtime arkts --release 6.0.0 --api-level 20 --format markdown
npx @arkcompat/cli catalog axios --ohpm-registry data/catalog/ohpm-registry-index.json
```
