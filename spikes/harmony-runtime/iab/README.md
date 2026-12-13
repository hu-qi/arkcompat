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

Both builds succeeded. The malformed input `!` exercises the decoder only when the app runs. A [later phone run](../PHONE.md) observed rejection on API 26. Valid decoding, feature equivalence and OHPM distribution remain unverified.
