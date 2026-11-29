# Release integrity rehearsal gate · Issue #11 / M5–M6

The existing `release-package (ubuntu-24.04)` and `release-package (macos-15)` jobs build the same commit twice, compare every artifact byte and verify archives, internal CLI checksums, SBOM/notices and CLI/Web smoke. This increment adds three deliberate failure probes and restored-input recovery to each job. It does not publish artifacts or validate DevEco installation, VSIX host loading, signatures, independent accuracy or formal acceptance.

## Negative and recovery probes

The probes mutate only `release-b` after the two original builds have passed verification. `release-a`, its checksums and the retained original artifacts are preserved.

1. Append one newline to the CLI archive without updating its digest; require the CLI checksum-mismatch diagnostic.
2. Move the Web archive outside the probe directory; require the exact missing-artifact diagnostic.
3. Add an empty DevEco ZIP; require the unexpected-artifact diagnostic because hosted runners explicitly expect no DevEco artifact.

Every negative case must exit nonzero, emit no success JSON and report the expected reason. A failed command for an unrelated reason is not a passing probe. Restore original bytes after each case, rerun the real CLI/Web smoke and require byte-identical verifier output compared with the initial check of that same directory. Existing tests and verification remain enabled.

Both platform artifacts retain the three rejection stdout/stderr pairs, `recovered.json`, original verifier output, actual checked-out commit, toolchain and original `SHA256SUMS`. The actual checkout can be a PR merge commit; do not conflate it with the PR head. Artifact retention is fourteen days. [Local probe evidence](evidence/release-integrity-gate-2026-11-29/local-probe.json) used an isolated copy of a downloaded main-CI artifact, not a locally rebuilt release or independent host acceptance.

## Required checks and remaining scope

Run [46277920932](https://github.com/hu-qi/arkcompat/actions/runs/46277920932) passed all 8/8 jobs. Downloaded evidence confirms both runners passed all three rejection cases, restored smoke and byte-identical recovery; every retained artifact hash matches its verifier output. The two exact release contexts are now required and bound to GitHub Actions app 15368. Protection read-back confirms the previous six contexts are retained, strict up-to-date and administrator enforcement remain enabled, and every other protection field is unchanged. See [CI and protection evidence](evidence/release-integrity-gate-2026-11-29/ci-and-protection.json). Observe the final PR blocked while required checks are pending and verify its final head before merging; YAML alone does not enforce merging policy.

Engineering coverage here is two hosted-runner packaging jobs and three negative cases on each. It is not all-surface parity or the complete Issue #11 release gate: DevEco packaging/host verification, public download verification, signing/trust, independent benchmark and final adjudication remain separate. Work packages remain 2/8 (25%); formal acceptance remains 0/5 (0%).

Rollback: revert the workflow increment and remove only the two release contexts from required checks if necessary. Retain the six pre-existing contexts, strict mode and administrator enforcement. Published v0.1.1 assets and tag are unchanged.
