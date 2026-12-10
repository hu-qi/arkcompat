# M4 product acceptance record · 2026-12-10

[Issue #6](https://github.com/hu-qi/arkcompat/issues/6) is the tracking issue. Each shipped entry point must be installable, process the same fixture or display its canonical report, and preserve finding IDs and status. Repeat relevant rejection, recovery and uninstall checks on the actual release packages.

The [reconstructed history candidate](https://github.com/hu-qi/arkcompat/tree/rebuild/product-history-candidate) at `ea6618c0caafde89dbbd2ed3406a283f810d1ae8` has the same tracked tree as PR #131 at `559ec247377ecc6f5f13907f2eb08b9e724d6be4`. Its nine commits start with a new root. Old release tags still identify the builds referenced in the [v0.1.1 evidence](evidence/release-0.1.1-2026-11-24/index.md).

| Entry point | Fresh candidate evidence | Remaining acceptance |
| --- | --- | --- |
| CLI | Clean install, automated scan/assessment/explain/report coverage, and extracted archive smoke with four inventory findings. An experimental bundled npm tarball installed offline into an empty prefix and emitted a byte-identical scan | Integrate reproducible npm packaging and verify the final release tarball, notices and checksums |
| VS Code | Installed VSIX on macOS arm64 with VS Code 1.149.1. Ten findings matched CLI IDs, messages, severities and locations on the source fixture. A second isolated run matched all four findings on the common Yarn Berry fixture. Uninstall succeeded after both runs | Test the marketplace artifact |
| Cursor | Installed the candidate VSIX in a signed Cursor 3.31.15 app (extension API 1.128.0) with an isolated macOS arm64 profile. All four common fixture findings matched CLI, and uninstall succeeded | Test the Open VSX artifact |
| DevEco Studio | Adapter regression tests passed. Local packaging stopped at signature verification. The isolated copy also failed sealed-resource checks, including Python bytecode files | Obtain a clean signed copy of the exact supported IDE build, rebuild the ZIP and repeat native installation, scan, navigation, recovery, restart and removal |
| Web | Packaged browser rejected an invalid report, recovered with the shared fixture and displayed all four canonical locations. Filtering by ID returned one of four, and keyboard clear removed the report. Automated tests exercised knowledge lookup | Recheck after deploying. The import hint still displays schema 0.10.0, while the supported report schema is 0.12.0 |
| MCP | Fresh stdio negotiation and scan had complete canonical parity with CLI on the four-finding Yarn Berry fixture. The suite also exercised explain, knowledge query, path rejection and lifecycle controls. An experimental bundled npm tarball installed offline into an empty prefix and returned the canonical report over stdio | Integrate npm packaging with release notices and provenance, and connect from each declared client |
| GitHub Actions | Candidate workflow exercised composite action and CLI parity on Ubuntu with Node 22 and 24 and on macOS with Node 24 | Test the distribution from a separate repository and exercise the reviewed snapshot path required by #6 |

The clean macOS arm64 checkout ran `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm check` (628/628 tests in 43 files), `pnpm verify:data-snapshots` and `pnpm verify:engineering-delivery`. Two local builds excluding DevEco matched across all seven files in that build configuration. The portable CLI, VSIX, Web archive, SBOM and third-party notices matched the published v0.1.1 digest list. The source archive is bound to the reconstructed candidate commit. See the [candidate GitHub Actions run](https://github.com/hu-qi/arkcompat/actions/runs/48561997469) for the eight passing hosted jobs.

Release approval remains pending. The curated snapshot has six candidates and zero reviewed mappings. Independent accuracy and original acceptance remain open. Five development-dependency alerts need release disposition. Neither affected package appears in the candidate portable CLI SBOM or the MCP production dependency tree. This check covers those two runtime outputs. Record installation results against the actual distribution artifacts before publishing them or closing #6.

For history cutover, preserve the current default branch tip, existing release tags and evidence references. Review which branch becomes the default and how open PRs and mirrors will be carried forward before changing remote branch protections or replacing the current default history.

## DevEco isolated lifecycle follow-up

DevEco Studio 26.0.0.865 loaded the published v0.1.1 ZIP from a separate
configuration, cache and plugin directory. Fresh, recovered and post-restart
reports all matched the CLI report byte for byte. The action navigated to
`package.json:5:21`, showed the expected diagnostic when inputs were removed,
and disappeared on restart after moving the test plugin out of the isolated
directory. The running regular IDE session was preserved. See the
[observations and digests](evidence/deveco-isolated-rehearsal-2026-12-10.json).

This run pre-staged the published ZIP. Fresh signed-input packaging and native
Install Plugin from Disk are still pending for this round. The prior
[v0.1.1 installation record](evidence/release-0.1.1-2026-11-24/index.md)
retains its native installation evidence.
