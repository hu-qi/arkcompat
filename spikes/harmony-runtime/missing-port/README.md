# API 20 missing-port controls

M2 · #4. Both candidates yield `unknown` under the checked-in snapshot. These developer probes exercise the evidence collection path. Independent labels and runtime review are pending.

## Observations on 2026-12-13

- The exact unscoped and `@ohos` lookups returned HTTP 404 from the OHPM repository. Both unscoped detail endpoints returned HTTP 200 with a generic success string. Both endpoints identified the positive control `@ohos/axios`.
- Neither of the two pinned TPC README files mentioned sharp or zod. The resource catalogue listed cross-compilation for **libvips**. This leaves the sharp JS binding unresolved. Renamed ports, other catalogues and later releases remain possible.
- The sharp 0.35.5 ESM entry imports a constructor using Node streams and a loader using Node module APIs and .node binaries. Compilation stopped on the JSON import attribute in utility.mjs. A local JSON import failed with the attribute and built without it. This probe covers the first parser failure only. It omits transitive packages, native builds, alternative loaders and transformations.
- The zod 4.6.7 ESM entry built with a JS bridge for string validation. Only the Zod build contained all four recorded Zod markers in the ABC. Whether the two validation calls return the expected results on a device remains open.

## Reproduction

1. Use the [observation file](../../../docs/evidence/missing-port-api20-2026-12-13.json) for exact URLs and SHA-256 values. Record HTTP status and response bytes with curl. Count lines containing each literal in the UTF-8 README files case-insensitively. Registry responses can change.
2. Verify each tarball against the exact npm version's dist.integrity. Inspect the packaged name, version and license. Copy regular files only, preserving paths under `package/` and rejecting traversal. Use only .js for Zod and .mjs for Sharp. Skip install scripts and dependency installation from the npm archives.
3. Use DevEco CLI 1.3.10 to create separate phone projects with `devecocli create --app-name ZodProbe --bundle-name org.arkcompat.zodprobe --api-level 20 --device-types phone` and the corresponding SharpProbe / org.arkcompat.sharpprobe names. Place the copied files under `entry/src/main/ets/pages/package/`. In pages, use [Index.ets](Index.ets), rename [check.d.ts.txt](check.d.ts.txt) to check.d.ts and set check.js to `export function check() { return 'control' }`.
4. Run `devecocli build --assemble-type assembleHap --modules entry` from each project root after each change. Save each successful HAP separately. A failed build may leave a previous HAP on disk. Replace check.js with [Sharp.js.txt](Sharp.js.txt) or [Zod.js.txt](Zod.js.txt), build, then include the corresponding original package/package.json and rebuild. The recorded package results include this manifest.
5. In SharpProbe, use [attribute.js.txt](attribute.js.txt) as check.js with a sibling sample.json containing `{"value":"control"}`. Rebuild with and without ` with { type: 'json' }`. Inspect module.json and ets/modules.abc in successful unsigned HAPs. Artifact digests identify individual builds.
6. From the built repository root run `node apps/evaluate/dist/index.js predict-missing-ports spikes/harmony-runtime/missing-port/cases.json data/knowledge/curated-provenance-snapshot.json 2026-12-13T09:02:53Z`. Expect two abstentions. These cases carry no blind labels.
