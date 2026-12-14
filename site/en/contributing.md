---
title: Contributing
---

# Contributing

Focused, reproducible contributions are welcome. This project demands evidence more than conclusions: an issue that maps an unknown boundary is worth more than an optimistic verdict.

## Filing an issue

Please include:

1. The target HarmonyOS release and API level, plus the runtime (`arkts` / `arkweb` / `react-native`).
2. A minimal reproduction that runs independently of your private project.
3. Expected versus actual classification, and the basis for your expectation.
4. Authoritative sources (official docs, release notes, registry pages) and the affected version range.
5. For a proposed mapping: covered functionality, runtime evidence, source licence and last-verification date.

Do not upload proprietary project files, tokens, private registry credentials or code you are not allowed to share.

## Sending a pull request

1. One focused change per PR, linked to an issue.
2. Any new detection rule needs regression tests and at least one negative case.
3. No logic that infers compatibility from a package name alone.
4. Update data provenance and docs when adding a rule, an adapter or a schema change.
5. Reproduce locally and record the commands and results; CI must pass before merge.

Before opening a PR, make sure `pnpm check` passes — it covers formatting, lint, types, tests, schema and documentation integrity.

## Security and privacy

Do not disclose security-sensitive findings in public issues. Until a private reporting channel exists, contact a maintainer privately. Static scanning must not execute third-party package scripts, and must not upload source to an AI service without explicit consent.

## Licence

Original contributions are released under MIT; third-party material keeps its own terms. Repository licensing, trademark use, external data import and distribution channels are maintainer decisions.

The full process, expectations and current state are in [CONTRIBUTING.md](https://github.com/hu-qi/arkcompat/blob/main/CONTRIBUTING.md) and the [open decisions record](https://github.com/hu-qi/arkcompat/blob/main/docs/DECISIONS.md).
