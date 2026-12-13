# Physical phone probes · M2 / #4

On 2026-12-13 one HarmonyOS 7.0.0.130 phone reported API 26. All six debug HAPs specified minimum and target API 20 (60000020), compile SDK 26.0.0.105. The [observations](../../docs/evidence/phone-api26-2026-12-13.json) record the last Text node from each app window, split at newlines with empty values preserved. This extends the earlier build-only observations. API 20 runtime behavior and independent accuracy remain open.

| Input | Observed result | Scope |
| --- | --- | --- |
| [Day.js](dayjs/README.md) OHPM 1.11.13 and npm 1.11.23 | Each matched all nine Node values | Core dates, normalization, invalid input, immutability and ISO output |
| [Axios](axios/README.md) OHPM 2.2.15 | All 11 events matched the npm 1.21.1 browser reference | Offline transport, interceptors, JSON and a pre-aborted signal. Legacy cancelToken still fails type checking. |
| CryptoJS OHPM 2.0.6 | All 20 outputs matched npm 4.2.0 | Four fixed inputs, five outputs each including a decrypted empty string |
| [IAB](iab/README.md) GitCode 5419aba | rejected | The decoder threw for !. The probe catches every exception, so the reason and valid decoding remain unknown. |
| [Zod](missing-port/README.md) npm 4.6.7 | pass | A minimum length of two accepted ok and rejected x via the JS bridge |

## Repeat on a dedicated development device

Use the linked probes' exact inputs. Use only a dedicated debug bundle with authorized local signing. The run used org.arkcompat.zodprobe for all six successive builds. Start with the Zod project, use separate copies with fresh pages directories and set the corresponding local file dependency in each entry manifest. Use the recorded source files as Index.ets and Cases.ets where applicable. For Axios use transport.ets as Index.ets. Keep the original Zod build for restoration. The Zod input hash identifies its npm archive and the IAB input hash identifies the locally built HAR.

For CryptoJS, compare the two input digests under cryptoReference. In a temporary directory copy the [reference](crypto/reference.mjs), [cases](crypto/Cases.ets) and [expected values](crypto/expected.json). Extract package/crypto-js.js from the pinned npm archive as crypto-js.cjs. Run node reference.mjs in that directory. The Node VM runs the pinned code outside the scanner. For the phone copy both .ets files from crypto/ and set @ohos/crypto-js to file:../libs/crypto-js-2.0.6.har. The fixed public test vectors measure interoperability only.

With one connected target, build each isolated copy using devecocli 1.3.10 and verify the HAP bundle, API levels and digest before installation. Run these commands for the dedicated test bundle only. The install replaces its preceding debug build.

```sh
devecocli build --assemble-type assembleHap --modules entry
hdc install -r entry/build/default/outputs/default/entry-default-signed.hap
hdc shell aa start -b org.arkcompat.zodprobe -a EntryAbility
hdc shell uitest dumpLayout -b org.arkcompat.zodprobe -p /data/local/tmp/arkcompat-probe.json
```

Wait for the app to render before dumping the layout. Compare the exact Text output with the recorded values, remove the temporary device layout, then restore the Zod build and verify pass. Keep signing material, raw device data and HAPs local. Rebuilds can have different signed digests.
