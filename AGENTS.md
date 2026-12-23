# AGENTS.md — ArkCompat development rules

Key references: [ROADMAP.md](ROADMAP.md) · [PRD](docs/PRD.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) · [QUALITY-GATES](docs/QUALITY-GATES.md) · [DECISIONS](docs/DECISIONS.md).

## Project principles

- **TypeScript-first.** Keep one deterministic compatibility engine; CLI, IDE, Web, MCP and CI are thin entry points.
- **Evidence, not guesses.** Do not mark an NPM→OHPM mapping or API risk verified without source, version or runtime evidence. Label uncertainty clearly and do not invent API support, release numbers or SDK behavior.
- **AI is advisory.** Generated explanations must not override verified rules or substitute for runtime tests. Request approval before sending user source to any remote model.
- **Safe offline scanning.** Do not execute untrusted package scripts while scanning. Keep data local by default and sanitize filenames, tokens, logs and report artifacts.
- **No mass autofix.** Keep changes scoped to an issue and explicit paths; avoid blanket repository rewrites or automatic issue submission.
- **Accurate metrics.** Distinguish synthetic fixtures from real projects and report counts (matched, mismatched, unknown/abstained) plainly.

## Workflow

1. Reference the tracked issue and read existing contracts and tests before coding.
2. Add negative/edge-case tests alongside fixes.
3. Implement the smallest safe change.
4. Run formatting, lint, typecheck, unit/integration tests and doc integrity checks before merging or closing issues.
5. Update docs and roadmap only after checks pass.

## Decision boundaries

Changes to repository license, trademark usage, third-party data import rights or plugin distribution routes require maintainer approval.
