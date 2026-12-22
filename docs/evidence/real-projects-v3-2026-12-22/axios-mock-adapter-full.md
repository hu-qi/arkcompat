# ArkCompat assessment report

Target: HarmonyOS 7\.0\.0 / arkts / API 26
Scanner: 0\.1\.1; schema: 0\.1\.0; rules: harmonyos\-6\.0\-to\-26\-rules\-v3 \(0e72726c61f2\); knowledge: arkcompat\-api20\-api26\-v3\-2026\-12\-22 \(485541065ba2, asOf 2026\-12\-22T23:59:59Z\)

## Summary

| Scope | Total | ohpm-release | gitcode-port | pure-js | missing-port | unknown |
|---|---:|---:|---:|---:|---:|---:|
| Runtime (deps/peer/optional) | 3 | 1 | 0 | 2 | 0 | 0 |
| Tooling (devDependencies) | 8 | 1 | 0 | 0 | 0 | 7 |

API calls: 74 total (5 incompatible, 0 conditional, 0 potential-risk, 69 unknown).

## Dependency assessments

| Module | Package | Version | Availability | Classification | Substitute | Limitations | Location | Recommended action |
|---|---|---|---|---|---|---|---|---|
| \. | fast\-deep\-equal | 3\.1\.3 | pure\-js | pure\-js\-usable | \- | \- | package\.json:54:5 | Reviewed as pure\-JS usable \(partial\) on arkts; verify excluded features \(direct\-cjs\-index\-js\-collision\-without\-wrapper\) against application usage\. |
| \. | is\-buffer | 2\.0\.5 | pure\-js | pure\-js\-usable | \- | \- | package\.json:55:5 | Reviewed as pure\-JS usable \(partial\) on arkts; verify excluded features \(node\-buffer\-runtime\-instance\) against application usage\. |
| \. | axios | 1\.7\.4 | ohpm\-release | recommended\-substitute | ohpm:@ohos/axios \(^2\.2\.15, partial\) | node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api | package\.json:44:5 | Evaluate reviewed ohpm substitute @ohos/axios \(^2\.2\.15\) for HarmonyOS 7\.0\.0 \(arkts, API 26\)\. Partial equivalence only; excluded features: node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api\. |
| \. | chai | 4\.5\.0 | unknown | unknown | \- | \- | package\.json:45:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | eslint | 9\.8\.0 | unknown | unknown | \- | \- | package\.json:46:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | mocha | 10\.7\.0 | unknown | unknown | \- | \- | package\.json:47:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | nyc | 17\.0\.0 | unknown | unknown | \- | \- | package\.json:48:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | typescript | 5\.5\.4 | unknown | unknown | \- | \- | package\.json:49:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | webpack | 5\.95\.0 | unknown | unknown | \- | \- | package\.json:50:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | webpack\-cli | 5\.1\.4 | unknown | unknown | \- | \- | package\.json:51:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | axios | 1\.7\.4 | ohpm\-release | recommended\-substitute | ohpm:@ohos/axios \(^2\.2\.15, partial\) | node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api | package\.json:41:5 | Evaluate reviewed ohpm substitute @ohos/axios \(^2\.2\.15\) for HarmonyOS 7\.0\.0 \(arkts, API 26\)\. Partial equivalence only; excluded features: node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api\. |

## API assessments

| Location | Module | Path | Status | Rule / Reason | Source | Recommended action |
|---|---|---|---|---|---|---|
| src/handle\_request\.js:40:19 | \./utils | \*\.findHandler | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/handle\_request\.js:54:7 | \./utils | \*\.purgeIfReplyOnce | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/handle\_request\.js:61:14 | \./utils | \*\.settle | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/handle\_request\.js:73:15 | \./utils | \*\.createCouldNotFindMockError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/handle\_request\.js:75:16 | \./utils | \*\.settle | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:54:24 | \./handle\_request | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:181:17 | \./utils | \*\.createAxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:191:17 | \./utils | \*\.createAxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:202:17 | \./utils | \*\.createAxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:208:17 | \./utils | \*\.createAxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:214:17 | \./utils | \*\.createAxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:228:17 | \./utils | \*\.createAxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:257:7 | \./utils | \*\.isEqual | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:258:7 | \./utils | \*\.isEqual | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.js:259:7 | \./utils | \*\.isEqual | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/utils\.js:81:10 | fast\-deep\-equal | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/utils\.js:106:5 | is\-buffer | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/utils\.js:108:5 | \./is\_blob | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/utils\.js:161:12 | axios | \*\.AxiosError\.from | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/abort\_request\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/abort\_request\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/asymmetric\.spec\.js:10:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/asymmetric\.spec\.js:11:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:12:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:13:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:23:7 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:469:25 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:471:21 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:534:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:544:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:554:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:566:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:596:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:633:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/basics\.spec\.js:899:20 | fs | \*\.createReadStream | incompatible | arkts\.node\-builtin\.bare\-fs | nodejs\-22\.23\.4\-builtins \(https://nodejs\.org/api/fs\.html\) | Replace filesystem calls with @kit\.CoreFileKit \(@ohos\.file\.fs\)\. |
| test/basics\.spec\.js:912:35 | fs | \*\.readFileSync | incompatible | arkts\.node\-builtin\.bare\-fs | nodejs\-22\.23\.4\-builtins \(https://nodejs\.org/api/fs\.html\) | Replace filesystem calls with @kit\.CoreFileKit \(@ohos\.file\.fs\)\. |
| test/basics\.spec\.js:922:20 | globalThis | Buffer\.from | incompatible | arkts\.global\.Buffer | harmonyos\-6\.0\-to\-26\-sdk\-rules\-v3 \(https://developer\.huawei\.com/consumer/cn/doc/doccenter\-references/api/development\-intro\-api\) | Use Uint8Array/ArrayBuffer or @kit\.ArkTS util\.TextEncoder/TextDecoder instead of Node\.js Buffer\. |
| test/cancelation\.spec\.js:12:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/cancelation\.spec\.js:13:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/cancelation\.spec\.js:17:20 | axios | \*\.CancelToken\.source | incompatible | arkts\.axios\-cjs\-cancel\-token | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Replace CommonJS axios\.CancelToken / CancelToken\.source\(\) with AbortController and signal; verify live cancellation on target HarmonyOS runtime\. |
| test/cancelation\.spec\.js:31:16 | axios | \*\.isCancel | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/cancelation\.spec\.js:37:20 | axios | \*\.CancelToken\.source | incompatible | arkts\.axios\-cjs\-cancel\-token | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Replace CommonJS axios\.CancelToken / CancelToken\.source\(\) with AbortController and signal; verify live cancellation on target HarmonyOS runtime\. |
| test/default\_instance\.spec\.js:10:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/default\_instance\.spec\.js:20:12 | axios | \*\.get | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/history\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/history\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/network\_error\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/network\_error\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/on\_any\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/on\_any\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\.spec\.js:38:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\.spec\.js:39:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\.spec\.js:108:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\.spec\.js:115:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\_on\_no\_match\.spec\.js:38:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\_on\_no\_match\.spec\.js:39:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\_on\_no\_match\.spec\.js:114:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/pass\_through\_on\_no\_match\.spec\.js:121:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/promise\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/promise\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/reply\_once\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/reply\_once\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/throw\_exception\_on\_no\_match\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/throw\_exception\_on\_no\_match\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/timeout\.spec\.js:11:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/timeout\.spec\.js:12:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/trailing\_slash\_baseurl\.spec\.js:38:16 | axios | \*\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| test/trailing\_slash\_baseurl\.spec\.js:39:12 | \.\./src | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| types/test\.ts:4:18 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| types/test\.ts:5:12 | axios\-mock\-adapter | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| types/test\.ts:6:8 | axios\-mock\-adapter | \*\.default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| types/test\.ts:9:3 | axios\-mock\-adapter | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| types/test\.ts:13:3 | axios\-mock\-adapter | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| types/test\.ts:20:3 | axios\-mock\-adapter | \* | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |

## Limitations

| Code | Path |
|---|---|
| compatibility\-not\-evaluated | \(project\) |
| commonjs\-exports\-not\-analyzed | \(project\) |
| unlisted\-global\-apis\-not\-analyzed | \(project\) |
| module\-mutations\-and\-returned\-values\-not\-analyzed | \(project\) |
| gitignore\-not\-applied | \(project\) |
| excluded\-directories\-not\-analyzed | \(project\) |
| dependency\-ranges\-partially\-validated | \(project\) |
| lockfile\-install\-state\-not\-verified | \(project\) |
| commonjs\-export\-mutation\-not\-analyzed | src/index\.js |
| module\-alias\-dataflow\-not\-analyzed | test/abort\_request\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/asymmetric\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/basics\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/cancelation\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/default\_instance\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/history\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/network\_error\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/on\_any\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/pass\_through\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/pass\_through\_on\_no\_match\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/promise\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/reply\_once\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/throw\_exception\_on\_no\_match\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/timeout\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/trailing\_slash\_baseurl\.spec\.js |
| module\-alias\-dataflow\-not\-analyzed | test/utils\.spec\.js |

## OHPM Registry Candidates for Unknown Dependencies (Unreviewed)

No unreviewed OHPM registry matches found for unknown deps.

## Adaptation Gap Leads (Not Found in OHPM Registry)

- Runtime dependencies (0): none
- Tooling devDependencies (7): chai, eslint, mocha, nyc, typescript, webpack, webpack\-cli
