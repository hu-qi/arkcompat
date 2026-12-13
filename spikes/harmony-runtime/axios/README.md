# Axios cancellation and offline request probe · Issue #4

For the [recorded build](../../../docs/evidence/axios-api20-build-2026-12-13.json), npm `axios@1.21.1` accepted the `cancelToken` option in TypeScript. The ArkTS compiler rejected this property on `AxiosRequestConfig` from `@ohos/axios@2.2.15` (10505001). The HAR exports a CancelToken symbol, but that does not make the option available on the typed request config. The [signal-based alternative](positive.ets) compiled with the HAR's own AbortController.

Keep the candidate inactive. In particular, the broad `request-cancellation` capability must not be interpreted as drop-in support for legacy token callers. Check migration to signals and cancellation before and during transport separately on a target device. No runtime rejection of the legacy JavaScript option has been established.

## Reproduction

After a frozen install, from the repository root, set `work` to a fresh temporary directory. Save the [npm archive](https://registry.npmjs.org/axios/-/axios-1.21.1.tgz) as `axios.tgz` and the [OHPM HAR](https://repo.harmonyos.com/ohpm/@ohos/axios/-/axios-2.2.15.har) as `axios.har` there. Verify both against the SHA-256 values in the record before reading or building. No dependency install is needed in the scanned project.

```sh
probe="$PWD/spikes/harmony-runtime/axios"
tar -xOf "$work/axios.tgz" package/index.d.ts > "$work/npm.d.ts"
tar -xOf "$work/axios.tgz" package/dist/browser/axios.cjs > "$work/npm-axios.cjs"
cp "$probe/npm-check.ts.txt" "$work/npm-check.ts"
pnpm exec tsc --strict --noEmit --target ES2022 --moduleResolution node --module commonjs --skipLibCheck "$work/npm-check.ts"
node "$probe/reference.mjs" "$work/npm-axios.cjs"
```

The TypeScript check validates the caller against the extracted declarations. The separate Node reference checks the browser bundle digest and runs the shared request method with an in-memory adapter. Its eleven events cover GET and POST dispatch, both interceptors, JSON transforms and pre-dispatch signal cancellation. No HTTP endpoint is contacted. The VM is a fresh context for this pinned library, not a sandbox for arbitrary code.

Use DevEco CLI to create a clean phone project.

```sh
devecocli create --app-name AxiosProbe --project-path "$work/Phone" --bundle-name org.arkcompat.axiosprobe --api-level 20 --device-types phone
cd "$work/Phone"
mkdir libs
cp "$work/axios.har" libs/axios-2.2.15.har
```

Set `dependencies["@ohos/axios"]` to `file:../libs/axios-2.2.15.har` in `entry/oh-package.json5`. Copy each of [negative.ets](negative.ets), [positive.ets](positive.ets) and [transport.ets](transport.ets) to `entry/src/main/ets/pages/Index.ets` in order. After each copy run `devecocli build --assemble-type assembleHap --modules entry`. Retain each log and each successful unsigned HAP separately. The negative control requires the specific missing-property error. Other build failures do not count. The second and third builds should both succeed. Compare the packed minimum and target APIs, embedded package version and requested permissions before any device run. On a separately authorized target compare the complete ArkAxiosProbe event array to the recorded reference and retain any differences.
