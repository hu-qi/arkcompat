---
title: FAQ
---

# FAQ

## Why is every default finding `unknown`?

Because default scanning loads no compatibility rules. Rules are a separately maintained snapshot that you supply explicitly; the tool will not guess that "this API should be fine" on HarmonyOS. Use `api-rules` or `assess` with `--rules` to get judged results.

## Does `unknown` mean "problematic"?

No. `unknown` means insufficient evidence: it neither supports nor opposes compatibility. Clearing it requires at least one of a rule, a build verification or a runtime verification.

## Will it install dependencies or run my code?

No. Scanning reads local files only: no installs, no source execution, no lifecycle scripts or project hooks. The only execution happens when the CI action builds the CLI itself.

## How far does ArkTS / `.ets` support go?

Partially. It produces an ArkUI-aware inventory of imports and calls and lists explicit limitations for what it cannot resolve. ArkTS type checking, SDK resolution and DSL semantics are not evaluated, so `.ets` conclusions are never stronger than JS/TS ones.

## Why no automatic "this library can replace that one" advice?

Because a replacement needs a version range, runtime evidence, functional coverage and source licensing; missing any one of them invites a wrong migration. The 6 mappings in the repository remain candidates, and the tool only performs conservative matching after a snapshot is explicitly loaded, including exclusion reasons.

## Can I use the report as a CI gate?

Yes, but be clear about what it gates. JSON is the source of truth and SARIF is for IDEs and CI. Since default findings are `unknown`, failing on "any finding" produces noise; configure a ruleset and base thresholds on it. Exit code `0` only means the inventory was produced.

## Does the report contain sensitive data?

It contains dependency names, module specifiers and relative filenames; URL-shaped declarations are redacted. Review before sharing.

## Is this production ready?

No. It is an early v0.1.1 preview and the report schema is experimental. See [capabilities and limits](/en/capabilities) for the known gaps.

## Which HarmonyOS versions are supported?

The target is given explicitly by `--release` and optionally `--api-level`. The tool never infers the mapping between them and never claims an SDK was exercised just because a release was passed in. The bundled ruleset uses API 20 as its engineering reference.

## Is there documentation in Chinese and English?

Yes. This site ships both Simplified Chinese and English pages. Governance and evidence documents (progress, acceptance, evidence receipts) stay Chinese-only and are not published here.
