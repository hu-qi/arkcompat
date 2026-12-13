# IAB API 20 build probe

M2, issue #4. Check the exact upstream identity and whether an independent ArkTS app can compile a codec call. Use the [recorded digests and commit](../../../docs/evidence/iab-upstream-2026-12-13.json). Build output hashes identify this run and may vary across builds.

1. In a clone of `https://gitcode.com/CPF-ApplicationTPC/ohos_iabtcf.git`, read `library/oh-package.json5`, `README.OpenSource` and `LICENSE` with `git show <commit>:<path>`. Match the declared npm upstream to the exact registry response and check the tarball against `dist.integrity` before inspecting its manifest and license.
2. Create two empty API 20 phone projects with DevEco CLI 1.3.10. In the first, copy only the pinned `library/` tree's `.ets`, `.json5`, `.json` and `.txt` files with their relative paths. Register `library` in the root `build-profile.json5` with `srcPath` set to `./library`. Use this local `library/hvigorfile.ts` with the generated project tooling.

   ```ts
   import { harTasks } from '@ohos/hvigor-ohos-plugin';
   export default { system: harTasks, plugins: [] };
   ```

3. Run `devecocli build --assemble-type assembleHar --modules library`. Copy `library/build/default/outputs/default/library.har` into the second project's `libs/iab.har` and compare SHA-256.
4. Set `@ohos/ohos_iabtcf` to `file:../libs/iab.har` in `entry/oh-package.json5` dependencies. Replace `entry/src/main/ets/pages/Index.ets` with [the probe](Index.ets). Run `devecocli build --assemble-type assembleHap --modules entry`. Inspect the unsigned HAP's `module.json` and `ets/modules.abc` for the recorded API values and markers.

Both builds succeeded. The malformed input `!` exercises the decoder only when the app runs. A [later phone run](../PHONE.md) observed rejection on API 26. The follow-up below exercises successful decoding. Feature equivalence and OHPM distribution remain open.

## Decoder comparison on a physical phone

The [observed outputs](../../../docs/evidence/iab-codec-2026-12-13.json) cover npm 1.5.21 on Node and the pinned GitCode 1.0.0 HAR on HarmonyOS 7.0.0.130, API 26. The HAP targeted API 20. These are synthetic developer cases.

The two version 2 core inputs in [Cases.ets](codec/Cases.ets) use the same creation and update time (2024-01-01 UTC), CMP version 7, screen 1, vendor list 42 and policy 4. The first uses CMP 42, EN/US, purpose 1 and vendors 1 and 3. The second uses CMP 101, FR/FR, purpose 2 and vendor 2. Both have service-specific consent. Each output lists the version, CMP ID and version, language, vendor list and policy versions, service-specific flag, publisher country, purpose bits 1–2 and vendor bits 1–3. All 13 values matched for each input.

| Additional input | npm | GitCode HAR |
| --- | --- | --- |
| Invalid character `!` | DecodingError | DecodingError |
| First core followed by `.8` (unknown segment) | TypeError | DecodingError |
| Truncated core `C` | DecodingError | DecodingError |
| Empty string | DecodingError | DecodingError |

A caller branching on TypeError for an unrecognized segment can take a different path after migration. The comparison covers error names only. Encoding, GVL parsing, HTTP and other runtime profiles require separate evidence.

1. From a built checkout, run `node spikes/harmony-runtime/iab/codec/reference.mjs < core-1.5.21.tgz` with the original npm archive. The script checks the pinned digest before extracting the CommonJS library into a temporary directory. It runs the same probe with the import redirected to that library.
2. Repeat the HAR procedure above using both .ets files in codec/ as the consumer pages. Follow the [dedicated debug device procedure](../PHONE.md) with the signed build. Compare all six lines of the app's Text output in order and restore the previous probe. The committed record contains the actual mismatch. The regression tests check recorded outputs and source digests without launching a phone.

## Embedded vendor list and encoding controls

The [encoding observations](../../../docs/evidence/iab-encoding-2026-12-13.json)
compare Node with one physical API 26 phone running the signed API 20 build.
All three outputs matched, including the missing-list error and the exact
encoded strings for both consent states. The phone ran the restored Zod
probe successfully after the comparison.

The [probe](encode/Cases.ets) first encodes a model without a vendor list.
The npm reference raises `EncodingError`. It then supplies an in-memory list
with one synthetic vendor, one purpose, list version 42 and policy version 4.
Both models use 2024-01-01 UTC as their creation and update time. The first
leaves the two consent bits clear and the second sets both. The reference
recovers both pairs of bits after encoding and decoding. UTC, Asia/Shanghai
and America/Los_Angeles produced identical output on Node.

1. Run `node spikes/harmony-runtime/iab/encode/reference.mjs < core-1.5.21.tgz`
   with the same pinned archive as the decoder test. Set `TZ` to each zone
   above for the repeat runs.
2. Use the HAR build described above. Copy both files ending in `.ets` from
   `encode/` into the consumer pages directory. Build the signed HAP with the
   [dedicated debug procedure](../PHONE.md). Verify the HAR digest, API levels
   and the compiled module before installation.
3. Compare the first line as an exception name. Split each remaining line on
   `|` into list readiness, vendor name, encoded string, decoded list version,
   purpose consent and vendor consent. Hash the exact ASCII encoded string
   without a newline using SHA-256. Compare both hashes and all fields.

These checks cover a synthetic list supplied as an object. Remote list
retrieval, cookies, timeouts, list updates and other policy versions remain
outside this probe.

## HTTP wrapper differences

The [offline comparison](../../../docs/evidence/iab-http-2026-12-13.json)
runs the pinned JSON wrappers against a simulated XMLHttpRequest and a simulated
Network Kit request. The port is transpiled with TypeScript. No requests leave
the process. No cookies, real timeout durations or device transport behavior
were tested.

| Input | npm wrapper | GitCode wrapper |
| --- | --- | --- |
| GET with `sendCookies` changed from false to true | Changes `withCredentials` from false to true | Sends identical request options for both calls |
| POST of a small object with timeout 250 | One timeout field | Sets both read and connect timeouts to 250 |
| POST of a circular object | Throws before returning a promise | Returns a rejected promise |

Both wrappers serialized the ordinary POST body identically and parsed the
same three synthetic success responses. When migrating a caller, check any
dependency on browser credentials. Use `try` around `await Json.post(...)`
to handle both failure paths. A synchronous catch alone misses the port's
rejection, and attaching only a promise handler misses the npm throw.

To reproduce, use the [pinned inputs](../../../docs/evidence/iab-upstream-2026-12-13.json).
From the repository root set `archive` to the verified npm tarball and `port`
to the local GitCode checkout. The script checks both module hashes before
execution. Review the code before running it. The Node VM provides separate
globals for the mocks and does not sandbox untrusted inputs.

```sh
tmp=$(mktemp -d)
tar -xOf "$archive" package/lib/cjs/Json.js > "$tmp/Json.js"
git -C "$port" show 5419aba74b8d1769e88417607f8afd09ef6f8156:library/src/main/ets/core/Json.ets > "$tmp/Json.ets"
node spikes/harmony-runtime/iab/http.mjs "$tmp/Json.js" "$tmp/Json.ets"
```
