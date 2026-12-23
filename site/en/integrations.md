---
title: Integrations
---

# Integrations

## AI Agent Integration (MCP & Skills)

ArkCompat ships both a local **MCP stdio server** (`@arkcompat/mcp`) and a portable **Agent Skill** (`skills/arkcompat-migration/SKILL.md`) for **Codex**, **Claude Code**, **AtomCode**, **DevEco Code**, and **Cursor**.

### MCP Tools

| Tool | Purpose |
| --- | --- |
| `compat.assess` | Run full migration assessment using bundled 1,266 API rules, 18 knowledge records, and 5,311 OHPM registry gap lookup |
| `compat.catalog` | Look up a single package or project dependencies in the OHPM registry and catalog indexes |
| `compat.scan` | Build a raw dependency and API inventory |
| `compat.summarize` | Return a compact summary of the latest `compat.assess` or `compat.scan` |
| `compat.explain` | Trace evidence for a 64-char `findingId` |
| `compat.query_knowledge` | Exact semver + target profile query against the loaded knowledge snapshot |

### MCP Configuration (AtomCode / DevEco Code / Cursor)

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

See [AGENT-INTEGRATION.md](https://atomgit.com/huqi/arkcompat/blob/main/docs/AGENT-INTEGRATION.md) for Codex TOML, Claude Code CLI, and Skill installation steps.

## Editors, Web Viewer, and CI

| Surface | Getting started |
| --- | --- |
| **VS Code / Cursor** | Install [v0.2.1 VSIX](https://atomgit.com/huqi/arkcompat/releases/download/v0.2.1/arkcompat-vscode.vsix), set `arkcompat.nodePath`, and run `ArkCompat: Scan Local Workspace` |
| **DevEco Studio** | Build with `pnpm package:deveco` (tested on macOS arm64 DevEco Studio 26.0.0.865) |
| **Local Web Viewer** | Extract [v0.2.1 Web archive](https://atomgit.com/huqi/arkcompat/releases/download/v0.2.1/arkcompat-web.tar.gz), run `node server.mjs`, and open `http://127.0.0.1:4318` |
| **GitHub Actions** | Use `.github/actions/arkcompat-scan` and consume `report-path` |
