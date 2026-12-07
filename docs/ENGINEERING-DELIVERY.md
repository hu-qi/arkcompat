# ArkCompat engineering delivery · 2026-11-29

The project owner explicitly changed the completion definition in the delivery conversation on 2026-11-29: finish the project and its engineering verification; formal acceptance, independent accuracy scoring and acceptance signatures do not block a complete engineering deliverable. This record applies that instruction to Issue #8 / M6. It does not establish compatibility accuracy, activate unreviewed mappings or change upstream licenses.

## Completion denominator

Engineering completion uses **E1–E8**, eight equally weighted packages. The old **A1–A8 = 2/8 (25%)** denominator mixed engineering tasks with independent evaluation and acceptance; it is retained as historical context and is no longer the current engineering progress denominator. The five original acceptance results are not reclassified as passed.

| ID | Engineering deliverable | Completion evidence |
| --- | --- | --- |
| E1 | Scope, supported inputs, installation instructions and limitations are explicit | This record, current PRD and target matrix; owner direction above |
| E2 | Deterministic dependency/source scanner and JSON/Markdown/SARIF reports work within documented bounds | Full format/lint/type/build/unit/integration suite, negative fixtures and schema checks |
| E3 | Target-aware rules, knowledge import/query/export, assessment and explanations are implemented | Assessment/knowledge regressions; real-project scan → explain → assess; canonical export and candidate rejection |
| E4 | CLI, VS Code, Cursor, DevEco, Web, MCP and CI adapters have executable evidence | Seven dated surface/host observations, fresh CLI/MCP capture and unchanged runtime-source binding |
| E5 | Local-only execution, resource boundaries, dependency audit and provenance are checked | Security/lifecycle regressions, dated audit, runtime SBOM/notices and checksum verification |
| E6 | Real-project walkthroughs and repeated resource/stability checks pass | Fixed Express, Changesets and OpenHarmony OHPM/ETS sample commits; three scans each, explain and assess |
| E7 | Separate usable release artifacts, download integrity and recovery are verified | v0.1.1 eight-file release; fresh download verifier, both hosted-runner double builds, six rejection/recovery probes and lifecycle records |
| E8 | Reproduction, maintenance and source handover are documented and checked | This runbook, pinned evidence receipt and required Actions; three-remote main/tag read-back recorded **at release time (2026-11-24, `f3c57e0`)** in the pinned [release-refs evidence](evidence/release-0.1.1-2026-11-24/release-refs.json). Post-delivery main resynchronization is a separate follow-up step and is not claimed here. |

[Evidence receipt](evidence/engineering-delivery-2026-11-29/manifest.json) pins the evidence file digests and runtime-source identities. `pnpm verify:engineering-delivery` checks that all eight packages are represented, their files have not drifted and the retained host evidence still applies to the application/core/adapter source. This is an evidence-integrity check, not independent authentication of the observations. CI runs the functional tests and real package rehearsals separately.

## Delivered functionality and explicit boundaries

- Dependency/source inventory supports the documented npm, pnpm, Yarn and OHPM formats and the bounded JS/TS/ETS analysis in [scanner scope](SCANNER-SLICE.md) and [capability matrix](CAPABILITY-GAP-MATRIX.md). Unsupported syntax/protocols and incomplete resolution remain explicit limitations or `unknown`; arbitrary package-manager installation and full ArkTS compiler analysis are not performed.
- `scan` produces an inventory. `api-rules` and `assess` explicitly select a local rules snapshot for static target-aware classification. A static rule result is not a device/runtime test.
- Knowledge import, query, canonical export, review/expiry/profile/conflict exclusions and reviewed-only recommendation logic are implemented. **The bundled six real-source records remain candidates; none is reviewed or active and no substitute is recommended from them.** The engineering deliverable includes working tooling and candidate metadata, not a verified real-world replacement catalog. Synthetic reviewed records test recommendation behavior and are not distributed as verified real data.
- IDE/CI adapters expose their documented inventory workflow. CLI assessment and Web/MCP knowledge metadata query are separate documented entry points; no unimplemented assessment UI is claimed.
- Supported observed GUI hosts are macOS arm64 VS Code, Cursor and DevEco versions recorded in the [v0.1.1 host evidence](evidence/release-0.1.1-2026-11-24/index.md). Linux/macOS Node execution is exercised in CI. Windows GUI support, marketplaces, remote AI, signatures/attestation and additional devices remain outside the current verified delivery matrix.
- DevEco installation, navigation, input-error recovery and restart were observed. Uninstall/rollback was demonstrated by isolated plugin-directory removal after shutdown; native UI uninstall is not claimed. No agreement acceptance or normal-profile mutation was automated.
- The Web viewer's old schema hint is a known cosmetic issue; its parser/schema regression and actual 0.12.0 report import work. It is not a blocking usability failure.

## Install and reproduce

Use Node 22.13+ on the 22 line, or Node 24; source builds use pnpm 10.34.9. The portable CLI and VSIX do not contain a Node executable. The DevEco ZIP uses the IDE-bundled Node.

Download all eight files from [GitHub v0.1.1](https://github.com/hu-qi/arkcompat/releases/tag/v0.1.1) or [AtomGit/GitCode releases](https://atomgit.com/huqi/arkcompat/releases). Verify the complete `SHA256SUMS` before extracting. Source at the release tag reproduces the published artifacts; current main adds engineering evidence, documentation and verification tools while its runtime binding explicitly checks which source remains identical. Do not replace immutable release assets with current-main builds.

```bash
# From the source checkout, without executing dependency lifecycle scripts:
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm verify:data-snapshots
pnpm verify:engineering-delivery

# One local scan and a sourced static assessment:
node apps/cli/dist/index.js scan fixtures/developer/yarn-berry-graph --runtime arkts --release 6.0.0 --api-level 20
node apps/cli/dist/index.js assess fixtures/developer/yarn-berry-graph --runtime arkts --release 6.0.0 --api-level 20 --rules data/rules/harmonyos-6.0-api20-rules.json --knowledge data/knowledge/curated-provenance-snapshot.json --as-of 2026-11-29T00:00:00Z
node apps/cli/dist/index.js knowledge-export data/knowledge/curated-provenance-snapshot.json

# Real stdio MCP client comparison, output outside the checkout:
node scripts/capture-parity-evidence.mjs --out /absolute/path/to/new-evidence
```

For a portable CLI, extract `arkcompat-cli-portable.tar.gz` into a new directory and run `node /absolute/path/to/cli/dist/index.js --help`. Run `scan` with your project path; `explain` takes a finding ID from that report. Local rules/knowledge snapshots can be supplied from the separately extracted source kit. No analyzed-project installation, build or package lifecycle script is required.

For VS Code/Cursor, install the VSIX into an isolated profile, set the trusted Node path in User settings and run **ArkCompat: Scan Local Workspace**. For DevEco use **Install Plugin from Disk**, restart, then **Tools → ArkCompat: Scan Current Project**. For Web, extract its tarball and run `node server.mjs` inside `arkcompat-web`; use the printed loopback address to import your local report. For MCP, build the source kit and configure a local stdio command `node /absolute/path/to/apps/mcp/dist/index.js --workspace /absolute/path/to/project --allow-report-access`; optional knowledge selection requires both `--knowledge-snapshot` and `--knowledge-as-of`. For CI, use the repository composite action pinned to the chosen commit and compare its report with CLI output as the quality workflow does.

Automated AtomGit page-download URLs returned HTTP 403 on the engineering host. The [official attachment download API](https://docs.atomgit.com/en/docs/apis/get-api-v-5-repos-owner-repo-releases-attach-files-file-name-download/) successfully delivered all eight files; [fresh download evidence](evidence/engineering-delivery-2026-11-29/downloads.json) records this route and the matching GitHub digests. The browser route is not counted as a passing observation.

## Recovery, uninstall and maintenance

- Keep a verified previous release in a separate directory. Verify a candidate before changing the active CLI path; rollback selects the previous directory. A checksum failure leaves the current installation untouched. Remove only task-owned install directories to uninstall the portable tools.
- Uninstall the VSIX from the isolated editor profile or restore the previous verified VSIX. For DevEco, stop the isolated IDE before removing/restoring its task-owned plugin directory; the native uninstall route is not part of the retained proof. Stop the Web/MCP process and remove its extracted directory to uninstall.
- Invalid inventory, unsafe paths, malformed reports/snapshots and limits return explicit errors. Preserve the failing input hash and diagnostic, restore known-good bytes, then repeat the scan. Do not remove tests or update integrity pins solely to hide a failure.
- Refresh data in a scoped reviewed change, retaining source/version/license/date and exclusion reasons. The bundled data gate is candidate-only; activation requires an explicit policy change and evidence for each real record. Expired, conflicting or unmatched records must remain excluded.
- Re-run the functional suite, source/evidence binding and relevant host checks after runtime changes. An old host observation cannot silently be reused when its bound application/adapter tree changes. A dated audit is a point-in-time observation; refresh it before subsequent deliveries.
- Engineering maintenance responsibility remains with the repository maintainer; repository Issues remain the feature/defect backlog. Historical acceptance Issue criteria are not automatically satisfied or closed by this engineering-completion decision.

Formal evaluation, external sign-off and real-device compatibility remain separately labeled historical/future activities. They do not block this owner-defined engineering delivery.
