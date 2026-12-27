# @arkcompat/mcp

Run the local ArkCompat MCP server over stdio with Node.js 22.13+ on the
22 line or Node.js 24. Install the package in a separate directory.
Use the absolute path to `node_modules/.bin/arkcompat-mcp` as the host command.

## Knowledge only

For a local installation under `/opt/arkcompat`, configure the following
arguments in your MCP host. Replace the installation and workspace paths
with existing absolute paths. The date freezes the example at the bundled
snapshot's creation time. Use a fresh UTC time when checking current validity.

```json
{
  "command": "/opt/arkcompat/node_modules/.bin/arkcompat-mcp",
  "args": [
    "--workspace", "/path/to/project",
    "--knowledge-snapshot", "/opt/arkcompat/node_modules/@arkcompat/mcp/data/knowledge/package-compatibility.json",
    "--knowledge-as-of", "2026-12-27T17:37:15Z"
  ]
}
```

Call `compat.query_knowledge` with an exact version and target.

```json
{
  "package": "axios",
  "version": "1.21.1",
  "target": { "os": "HarmonyOS", "release": "6.0.0", "runtime": "arkts", "apiLevel": 20 }
}
```

The bundled Axios record is reviewed (`npm.axios.to.ohos-axios.api20`) and
returns `@ohos/axios` as a partial replacement; unreviewed candidate records
return `unknown`, empty matches and the exclusion reason `not-reviewed`. Omit
both knowledge arguments to start with no snapshot. Supplying a snapshot grants
the host access to its metadata.

## Report access

Only add `--allow-report-access` if the host may receive project data. A host
can forward results to a remote model. Review its data policy first.
Use `compat.assess` (or `compat.scan`) with `project` set to `.` and the target above, then call `compat.plan` (`{ "lang": "en" | "zh-CN" }`), `compat.triage` (`{ "tier": ..., "category": ..., "limit": ... }`), `compat.summarize`, or `compat.explain`.

See [workspace limits and privacy](https://github.com/hu-qi/arkcompat/blob/main/docs/LOCAL-MCP.md)
and the [snapshot register](https://github.com/hu-qi/arkcompat/blob/main/docs/DATA-PROVENANCE-REGISTER.md).
