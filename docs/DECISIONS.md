# Decisions, Assumptions & Expert Escalations

## Current owner decision · Engineering completion (2026-11-29)

- **Date:** 2026-11-29.
- **Decision-maker / authority:** Project owner (the requester), in the delivery conversation; quoted verbatim below.
- **Evidence link:** The owner instruction quoted verbatim in the delivery conversation (reproduced below). This decision relies on that instruction, not on a signed external artifact; no such artifact is claimed.
- **Considered options:** (a) keep A1–A8 with formal acceptance as a completion blocker; (b) measure engineering progress by E1–E8 while retaining formal acceptance as a separate, unpassed track. Option (b) was directed by the owner.
- **Rationale:** Owner directed that implementation plus engineering verification constitutes a complete engineering deliverable and that formal acceptance should not block it.
- **Scope of decision:** Completion definition and progress denominator only. It does not change acceptance thresholds, activate unreviewed knowledge, alter licenses or distribution routes, relax security, or mark any formal metric passed.
- **Revisit trigger:** Owner changes the supported scope or commissions formal evaluation.

The project owner explicitly instructed in the delivery conversation: “不要考虑正式验收” and “项目写完、验证完毕” constitutes a complete deliverable, then instructed “继续完成至 100%”. Therefore current engineering completion is measured by E1–E8 in [ENGINEERING-DELIVERY](ENGINEERING-DELIVERY.md). Formal acceptance, independent accuracy scores and acceptance signatures are not prerequisites for this delivery. The historical A1–A8 25% denominator is superseded for engineering progress; original formal metrics are not marked passed.

This instruction does not authorize invented data, unverified substitutions, hidden failures, remote source upload, relaxed security or silent capability claims. Existing bounded scanner formats, static evidence tiers, candidate-only bundled knowledge, local disk-install/release channels and tested-host limitations remain explicit. Independent assessment and future ecosystem/runtime expansion remain separate backlog work.

**Updated:** 2026-11-29 (this engineering-completion decision); the D-01–D-10 table below was last updated 2026-11-12. A question here is an actual **project decision** or request for non-public evidence, not something readily answerable by reading basic documentation. Candidate proposals (`A1`–`A4`, `A6`) are documented in [ACCEPTANCE-PROTOCOL](ACCEPTANCE-PROTOCOL.md) and [TARGET-MATRIX](TARGET-MATRIX.md) for explicit owner/adjudicator sign-off.

| ID   | Status                                            | Decision or dependency                                    | Working default                                                                                                                                                           | Needed from Huawei / owner                                                                                    | Due               |
| ---- | ------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------- |
| D-01 | Confirmed (2026-11-13)                            | Official target runtime matrix for HarmonyOS 6.0.0+       | HarmonyOS 6.0.0 / API 20 floor confirmed; Phone ArkTS & ArkWeb confirmed as v1 target; RN/non-phone deferred                                                             | Ratified via S-01 by project owner                                                                            | Closed 2026-11-13 |
| D-02 | Confirmed (2026-11-13)                            | Independent acceptance protocol                           | [Candidate protocol](ACCEPTANCE-PROTOCOL.md) metrics & formulas confirmed; developer fixtures stay regression-only                                                        | Ratified via S-03 by project owner                                                                            | Closed 2026-11-13 |
| D-03 | Confirmed (2026-11-13)                            | Substitute recognition 100% interpretation                | Verified scoped substitutions only; non-null precision + coverage floor; zero false confident recommendations                                                             | Ratified via S-04 by project owner                                                                            | Closed 2026-11-13 |
| D-04 | Confirmed (2026-11-13)                            | Verified port / missing port definitions                  | 5-way taxonomy (`ohpm-release`, `gitcode-port`, `pure-js`, `missing-port`, `unknown`) approved                                                                            | Ratified via S-05 by project owner                                                                            | Closed 2026-11-13 |
| D-05 | Confirmed (2026-11-13)                            | DevEco Studio plugin SDK & distribution                   | `--disk-install` v1 delivery confirmed for DevEco Studio 26.0.0.865; public marketplace deferred                                                                          | Ratified via S-02 by project owner                                                                            | Closed 2026-11-13 |
| D-06 | Confirmed (2026-11-13)                            | Trusted ecosystem compatibility data                      | Curated public provenance only; Lottie candidate kept local/inactive per Claude Code independent review                                                                   | Ratified via S-08 by project owner                                                                            | Closed 2026-11-13 |
| D-07 | Confirmed (2026-11-13)                            | Frontend/build stack                                      | TypeScript 5.9.3, Node 22/24, pnpm 10.34.9 monorepo, Vitest + ESLint + Prettier confirmed                                                                                 | Ratified by project owner                                                                                     | Closed 2026-11-13 |
| D-08 | Resolved (2026-11-07 / 2026-11-13)                | License/publication policy                                | MIT confirmed for original code; third-party notices and upstream `@yarnpkg/lockfile` BSD-2-Clause documented in `THIRD-PARTY-NOTICES.json`                               | Ratified via S-09 by project owner                                                                            | Closed 2026-11-13 |
| D-09 | Confirmed (2026-11-13)                            | Product entry points & optional AI                        | Six v1 surfaces committed: CLI, VS Code/Cursor VSIX, DevEco ZIP, Web viewer, MCP stdio server, and CI scan adapter; Remote AI deferred                                   | Ratified via S-02 by project owner                                                                            | Closed 2026-11-13 |
| D-10 | Resolved (no-import retained)                     | Legacy code migration (`ohpm-npm-compat-assistant` PR #2) | Audited 2026-11-06 in [LEGACY-AUDIT](LEGACY-AUDIT.md) ([Issue #9 closed](https://github.com/hu-qi/arkcompat/issues/9), PR #20 `7376eba`); zero legacy code/data imported  | Revisit only if an explicit future scoped review proposes adopting a licensed, independently tested component | Closed 2026-11-06 |

## Decision record format

Every resolved row must include date, decision-maker, considered options, rationale, evidence link, scope of decision and revisit trigger. Proposals must not be treated as approved.

### Expert session focus

Discuss API/compatibility edge cases without published answers, access to vetted internal compatibility data, adjudication of 100% substitutions, DevEco extension constraints and real acceptance ownership. Do not spend expert time asking for basic CLI/AST implementation instructions.

### Risks / mitigations

- **R1 Acceptance ambiguity:** freeze rubric early and track caveats; preserve original thresholds.
- **R2 Unreliable mappings:** manual verified tier + provenance + explicit abstention.
- **R3 Too many interfaces:** shared core + vertical parity + early DevEco feasibility gate; escalate scope tradeoffs.
- **R4 Time pressure:** tests and release engineering included in milestones, not deferred until final week.
- **R5 Licensing/IP:** import none of the legacy or third-party data until checked.
- **R6 Silent false positives:** negative fixtures and post-classification verification; track false-confidence count.

## D-07 engineering spike defaults · 2026-11-03

The Issue #3 implementation uses Node 22.13+ (22 line) / Node 24, pnpm 10.34.9, TypeScript 5.9.3 Compiler API and project references, ESLint, Vitest and Prettier. These are reversible engineering defaults selected for an executable local inventory spike; D-07 remains Proposed pending owner confirmation. TypeScript remains on the supported typescript-eslint range. Packages are private; package publication and staffing remain separate decisions. Revisit when the runtime matrix, parser requirements or maintainer approval changes.

## D-08 repository license and product thresholds · 2026-11-07

The project requester explicitly selected MIT in the delivery conversation. This resolves the original repository license choice; leaving it unspecified was the earlier state. The [MIT license](../LICENSE) and root SPDX metadata record the selected terms for original ArkCompat contributions. This decision does not grant rights to third-party/Huawei data or trademarks and does not publish a package. Revisit if the owner changes the license policy or a proposed import requires separate rights/attribution review.

The requester also confirmed the original dependency scan ≥80%, replacement identification 100%, incompatible API identification ≥80% for HarmonyOS 6.0.0 and later, missing-port identification ≥80%, and delivery of the replacement knowledge base. This confirms the thresholds in [QUALITY-GATES](QUALITY-GATES.md); it does not approve a scoring formula, name an independent reviewer or establish any measured result. [Huawei's 6.0.0 release overview](https://developer.huawei.com/consumer/en/doc/harmonyos-releases/overview-600) establishes API 20 as the minimum-version engineering reference. Device/runtime profiles, later release coverage and independent adjudication still need separate evidence under D-01–D-04.

The 2026-11-12 [supply-chain audit](SUPPLY-CHAIN-AUDIT.md) inventories the
production licenses and records the exact upstream Yarn `v1.1.0` license source
for `@yarnpkg/lockfile@1.1.0` while retaining its `missing-license-file` gap.
This makes the evidence reviewable but does not resolve S-09. External data
terms, trademark use, legal disposition, signing/trust and publication channels
remain pending.

## D-05 DevEco Studio disk-install route · 2026-11-10

In DevEco Studio 26.0.0.865 (macOS arm64), the `--disk-install` route was verified using the IDE's native "Install Plugin from Disk" workflow ([PR #49](https://github.com/hu-qi/arkcompat/pull/49)). The staged probe ZIP installed cleanly without pre-staging, loaded on IDE restart, generated a byte-identical Schema 0.8.0 CLI report, and navigated the editor caret to `main.ts:2:1`. This confirms local plugin feasibility; public marketplace distribution, signing, and update policies under #6 remain pending.

## Runtime evidence boundary · 2026-11-11

The confirmed acceptance floor remains HarmonyOS 6.0.0 / API 20 and later. Two
developer observations answer different questions:

- The 2026-11-09 original probe ran on an actual HarmonyOS 6.0.0 / API 20
  emulator, with caller-log-level load and cleanup observations.
- The 2026-11-11 amended lifecycle probe was packed into an API 20 target HAP
  and ran on a HarmonyOS 7.0.0 / API 26 emulator, with direct library-event
  evidence and a matching Web rerun.

The amended observation does not establish API 20 runtime behavior. It also
does not approve a target matrix, scoring rubric, mapping import or independent
acceptance. At the time of that observation D-01–D-04 were open; the table now
records their 2026-11-13 confirmation, which still does not establish any
measured result or runtime support.

## Pending owner/adjudicator sign-off bundle (A5 / A8 · 2026-11-12)

All engineering candidate proposals for Stage 1 are now ready for a single sign-off pass for downstream formal acceptance; M0 Issue [#1](https://github.com/hu-qi/arkcompat/issues/1) already closed on 2026-11-12:

1. **Scoring & partial substitution (`D-02`, `D-03`, `D-04`)**: Approve or amend [ACCEPTANCE-PROTOCOL](ACCEPTANCE-PROTOCOL.md) (F1/precision/recall formulas, non-vacuous coverage floor for `100%`, partial-equivalence rules, and 5-way missing-port criteria).
2. **Target runtime & v1 surface scope (`D-01`, `D-05`, `D-09`)**: Approve or amend [TARGET-MATRIX](TARGET-MATRIX.md) (whether `react-native`, non-phone devices, and Optional Remote AI are deferred past 2026-12-23, and whether DevEco 2026-12-23 delivery uses `--disk-install` vs. public marketplace/trustlist).
3. **Independent adjudication & blind labels (`A5`)**: Name the independent label provider, non-author reviewer, and final acceptance adjudicator, along with dataset licenses and access boundaries.
4. **Lottie candidate disposition (`D-06` / L5)**: Decide whether to keep `@ohos/lottie@2.0.0` local/inactive until API 20 runtime rerun + real-device/stress prerequisites are satisfied, or schedule those tests in an approved environment.

## Owner authorization and evidence correction · 2026-11-13

The owner explicitly authorized continuation of all remaining work in the delivery conversation. This authorizes implementation, review preparation, test execution, normal PR/merge and eventual publication once the required gates pass. It does not establish measured results, supply independent labels, grant third-party rights or constitute a signature by Claude Code/Anthropic. Proposed scope and scoring can proceed under this authorization; final result acceptance remains evidence-dependent.

The generated sign-offs and reviewed snapshot in PR #119 have been withdrawn. See [ACCEPTANCE-CORRECTION](ACCEPTANCE-CORRECTION.md). Lottie remains local and inactive under the existing scoped review boundary.

## v0.1.0 release status · 2026-11-15

S-10 authorized publication of v0.1.0, and the release was published on
2026-11-13 at `f64d4f3`. Publication authorization is not acceptance: this
round reproduced four P1 engineering defects in the published assets and three
release-note misstatements. The defects are fixed only on the unreleased
`codex/v0.1.0-release-verification` branch (`a52898c`, `a433b71`, `d807030`).

The published tag and assets are treated as **immutable evidence** and were not
rewritten. A replacement patch release, corrected release notes, CI validation
of the fix branch, independent clean-host reproduction and any signing route
need a new owner decision. No confirmed decision above is reopened by this
record, and none of them establishes accuracy, Huawei acceptance or formal
completion. See [release verification](RELEASE-0.1.0-VERIFICATION.md) and
[follow-ups](RELEASE-0.1.0-FOLLOWUPS.md).


## v0.1.1 patch publication · 2026-11-24

The owner explicitly authorized verification followed by publication to the applicable platforms on 2026-11-24. PR #125 delivers the already-merged fixes with patch identity 0.1.1 and corrected release notes. GitHub and the shared AtomGit/GitCode repository publish the eight separately packaged/integrity assets at `f3c57e0e5f19832a9acf8111669f21377f9af46b`; tag v0.1.0 is unchanged. Release-commit CI, repeated packaging and post-download smoke pass. Disk-install routes, deferred marketplaces/registries and checksum integrity remain unchanged. This is publication authorization and engineering evidence, not independent accuracy or final acceptance (0/5). See [release evidence](evidence/release-0.1.1-2026-11-24/index.md).
