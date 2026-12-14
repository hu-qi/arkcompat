---
title: Integrations
---

# Integrations

Every entry point shares the same scanner and the same report contract. Clients only parse arguments and present results; none of them implements compatibility logic.

## CLI

```bash
node apps/cli/dist/index.js scan <project> --runtime arkts --release 6.0.0
```

The base entry point, and the one every other surface ultimately calls. See the [CLI reference](/en/cli).

## Local Web viewer

```bash
pnpm web
```

Open `http://127.0.0.1:4318` and select a JSON report you already generated. The file is read in the browser and **never uploaded**; the page shows the target profile, schema, counts, finding evidence and limitations, with literal search and rule filtering.

To query local knowledge metadata, name one snapshot explicitly at startup:

```bash
node apps/web/server.mjs --port 0 \
  --knowledge-snapshot /absolute/path/to/snapshot.json \
  --knowledge-as-of 2026-11-07T00:00:00Z
```

The two knowledge flags must appear together; the snapshot is loaded once and requires a restart to change.

## MCP server

```bash
node apps/mcp/dist/index.js \
  --workspace /absolute/path/to/approved/workspace \
  --allow-report-access
```

The process waits for MCP requests on stdin and reserves stdout for JSON-RPC. It exposes `compat.scan`, `compat.explain` and an optional `compat.query_knowledge`; the latter is only available after a snapshot is loaded at startup and never generates migration advice.

## VS Code / Cursor

The extension adds `ArkCompat: Scan Local Workspace`, reporting findings as informational diagnostics in Problems while preserving canonical IDs and locations. It never scans automatically, uploads anything, or runs workspace scripts.

- Target settings: `arkcompat.runtime`, `arkcompat.release`, `arkcompat.apiLevel` (0 omits the API level).
- The executable Node path must be set in **User** settings as `arkcompat.nodePath`; workspace settings cannot select it.

## DevEco Studio

The plugin is installed from disk (`Settings → Plugins → gear → Install Plugin from Disk`) and runs the bundled JavaScript CLI with the IDE's own `tools/node/bin/node`. Loading, scanning and source navigation are verified on macOS arm64 with DevEco Studio 26.0.0.865; marketplace publication, signing and auto-update remain future work.

## CI

The repository provides a composite action, `.github/actions/arkcompat-scan`, which builds a pinned CLI, scans the checked-out project and exposes the canonical JSON path.

```yaml
- uses: hu-qi/arkcompat/.github/actions/arkcompat-scan@<VERIFIED_FULL_COMMIT_SHA>
  with:
    project: .
    runtime: arkts
    release: "6.0.0"
```

The job requires a trusted Node 22.13+/24 and pnpm 10.34.9 on the runner. Pin third-party actions by full SHA, keep the token read-only, and never use this on `pull_request_target` with untrusted input.

Per-surface notes live in the [repository docs](https://github.com/hu-qi/arkcompat/tree/main/docs): Web viewer, MCP, VS Code, DevEco and the CI action each have their own page.
