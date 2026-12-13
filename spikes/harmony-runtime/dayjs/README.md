# Day.js on HarmonyOS · Issue #4, M2

The candidate covers core parsing, immutable date arithmetic and ISO formatting in ArkTS. Run the same [nine cases](Cases.ets) against the exact **npm 1.11.23** package and **OHPM 1.11.13** package. The [reference](expected.json) includes invalid input and non-strict normalization of 2023-02-29. A normalized date is not strict calendar validation.

## Node reference

From a frozen ArkCompat install, use a temporary directory outside the checkout. Save each archive there and compare SHA-256 before consuming any files.

| Source | SHA-256 |
| --- | --- |
| [OHPM 1.11.13](https://repo.harmonyos.com/ohpm/dayjs/-/dayjs-1.11.13.tgz) | `be0396c0f91583421b68f9a034227fb552eb87d93e59add775d533a65f70e47e` |
| [npm 1.11.23](https://registry.npmjs.org/dayjs/-/dayjs-1.11.23.tgz) | `7da0ff55ddb6d4050b91ea0a11a8e9d92c048305155039387373f20be080e594` |

Use `dayjs-<version>.tgz` filenames. Set `work` to the temporary directory. From the repository root run

```sh
probe="$PWD/spikes/harmony-runtime/dayjs"
for version in 1.11.13 1.11.23; do
  tar -xOf "$work/dayjs-$version.tgz" package/dayjs.min.js |
    node "$probe/baseline.mjs" "$version" || exit 1
done
```

This standalone developer probe executes only the digest-pinned library and the shared case function. It runs outside the scanner. The Node VM provides a fresh context, not a security boundary.

## ArkTS on a phone emulator

Use the [isolated emulator procedure](../../../docs/HARMONYOS-API20-RUNTIME.md) with an API 20 image. In a fresh directory for each version run

```sh
devecocli create --app-name DayProbe --project-path "$PWD/PhoneProject" --bundle-name org.arkcompat.dayprobe --api-level 20 --device-types phone
cd PhoneProject
mkdir libs
cp "$work/dayjs-$version.tgz" libs/
cp "$probe/"*.ets entry/src/main/ets/pages/
```

Set `dependencies.dayjs` in `entry/oh-package.json5` to `file:../libs/dayjs-<version>.tgz`. Run `devecocli build --assemble-type assembleHap --modules entry`. Check the resolved module digest against [baseline.mjs](baseline.mjs), the embedded version in `ets/modules.abc`, and the minimum and target APIs in the packed `module.json`.

On a fresh task-owned emulator with no prior installation, target that emulator explicitly with `hdc -t "$serial"`. Install the unsigned HAP, start `EntryAbility` in `org.arkcompat.dayprobe`, and capture the `ArkDayProbe` results from that process only. Compare the full ordered array with the Node output. Uninstall after each run. Retain failures and runtime identity separately from build results.

No plugins, locale loading, physical devices, other versions or production builds are covered by this procedure. These authored cases do not qualify as independent labels.

## Recorded build

The [2026-12-13 observation](../../../docs/evidence/dayjs-api20-build-2026-12-13.json) records both Node arrays and two unsigned debug HAPs built sequentially in a single clean scaffold. Each compiled ABC contained its expected `dayjs|<version>|dayjs.min.js` marker. These hashes identify the observed artifacts. A rebuild may have different packaging metadata. The emulator required separate license confirmation before launch. No device result is included.
