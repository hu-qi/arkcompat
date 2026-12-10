# M4 product acceptance record · 2026-12-10

[Issue #6](https://github.com/hu-qi/arkcompat/issues/6) is the tracking issue. Each shipped entry point must be installable, process the same fixture or display its canonical report, and preserve finding IDs and status. Repeat relevant rejection, recovery and uninstall checks on the actual release packages.

The [reconstructed history candidate](https://github.com/hu-qi/arkcompat/tree/rebuild/product-history-candidate) at `ea6618c0caafde89dbbd2ed3406a283f810d1ae8` has the same tracked tree as PR #131 at `559ec247377ecc6f5f13907f2eb08b9e724d6be4`. Its nine commits start with a new root. Old release tags still identify the builds referenced in the [v0.1.1 evidence](evidence/release-0.1.1-2026-11-24/index.md).

| Entry point | Fresh candidate evidence | Remaining acceptance |
| --- | --- | --- |
| CLI | Clean install, automated scan/assessment/explain/report coverage, and extracted archive smoke with four inventory findings | Verify the actual npm tarball installation and command in a clean environment |
| VS Code | Installed VSIX on macOS arm64 with VS Code 1.149.1. Ten findings matched CLI IDs, messages, severities and locations on the source fixture. Uninstall succeeded | Repeat with the common cross-entry fixture and test the marketplace artifact |
| Cursor | The candidate VSIX matches the v0.1.1 artifact by SHA-256. The fresh editor download could not be mounted | Repeat native install, scan, diagnostic parity and uninstall in an isolated Cursor profile |
| DevEco Studio | Adapter regression tests passed. Local packaging stopped at signature verification. The isolated copy also failed sealed-resource checks, including Python bytecode files | Obtain a clean signed copy of the exact supported IDE build, rebuild the ZIP and repeat native installation, scan, navigation, recovery, restart and removal |
| Web | Packaged browser rejected an invalid report, recovered with the shared fixture and displayed all four canonical locations. Filtering by ID returned one of four, and keyboard clear removed the report. Automated tests exercised knowledge lookup | Recheck after deploying. The import hint still displays schema 0.10.0, while the supported report schema is 0.12.0 |
| MCP | Fresh stdio negotiation and scan had complete canonical parity with CLI on the four-finding Yarn Berry fixture. The suite also exercised explain, knowledge query, path rejection and lifecycle controls | Test a clean install from the intended distribution and connect with the declared client |
| GitHub Actions | Candidate workflow exercised composite action and CLI parity on Ubuntu with Node 22 and 24 | Complete the hosted macOS run, test the distribution from a separate repository and exercise the reviewed snapshot path required by #6 |

The clean macOS arm64 checkout ran `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm check` (628/628 tests in 43 files), `pnpm verify:data-snapshots` and `pnpm verify:engineering-delivery`. Two local builds excluding DevEco matched across all seven files in that build configuration. The portable CLI, VSIX, Web archive, SBOM and third-party notices matched the published v0.1.1 digest list. The source archive is bound to the reconstructed candidate commit. See the [candidate GitHub Actions run](https://github.com/hu-qi/arkcompat/actions/runs/48561997469) for hosted status.

Release approval remains pending. The curated snapshot has six candidates and zero reviewed mappings. Independent accuracy and original acceptance remain open. Five development-dependency alerts need release disposition. Record installation results against the actual distribution artifacts before publishing them or closing #6.

For history cutover, preserve the current default branch tip, existing release tags and evidence references. Review which branch becomes the default and how open PRs and mirrors will be carried forward before changing remote branch protections or replacing the current default history.
