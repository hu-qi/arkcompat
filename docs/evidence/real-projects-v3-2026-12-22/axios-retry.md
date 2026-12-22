# ArkCompat assessment report

Target: HarmonyOS 7\.0\.0 / arkts / API 26
Scanner: 0\.1\.1; schema: 0\.1\.0; rules: harmonyos\-6\.0\-to\-26\-rules\-v3 \(0e72726c61f2\); knowledge: arkcompat\-api20\-api26\-v3\-2026\-12\-22 \(485541065ba2, asOf 2026\-12\-22T23:59:59Z\)

## Summary

| Scope | Total | ohpm-release | gitcode-port | pure-js | missing-port | unknown |
|---|---:|---:|---:|---:|---:|---:|
| Runtime (deps/peer/optional) | 2 | 1 | 0 | 0 | 0 | 1 |
| Tooling (devDependencies) | 17 | 1 | 0 | 0 | 0 | 16 |

API calls: 226 total (2 incompatible, 0 conditional, 0 potential-risk, 224 unknown).

## Dependency assessments

| Module | Package | Version | Availability | Classification | Substitute | Limitations | Location | Recommended action |
|---|---|---|---|---|---|---|---|---|
| \. | is\-retry\-allowed | 2\.2\.0 | unknown | unknown | \- | \- | package\.json:32:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | @types/axios | 0\.14\.0 | unknown | unknown | \- | \- | package\.json:38:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | @types/jasmine | 5\.1\.2 | unknown | unknown | \- | \- | package\.json:40:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | @types/node | 20\.9\.1 | unknown | unknown | \- | \- | package\.json:39:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | @typescript\-eslint/eslint\-plugin | 6\.11\.0 | unknown | unknown | \- | \- | package\.json:41:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | @typescript\-eslint/parser | 6\.11\.0 | unknown | unknown | \- | \- | package\.json:42:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | axios | 1\.6\.2 | ohpm\-release | recommended\-substitute | ohpm:@ohos/axios \(^2\.2\.15, partial\) | node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api | package\.json:43:5 | Evaluate reviewed ohpm substitute @ohos/axios \(^2\.2\.15\) for HarmonyOS 7\.0\.0 \(arkts, API 26\)\. Partial equivalence only; excluded features: node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api\. |
| \. | eslint | 8\.53\.0 | unknown | unknown | \- | \- | package\.json:44:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | eslint\-config\-prettier | 9\.0\.0 | unknown | unknown | \- | \- | package\.json:45:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | eslint\-plugin\-jasmine | 4\.1\.3 | unknown | unknown | \- | \- | package\.json:46:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | eslint\-plugin\-prettier | 5\.0\.1 | unknown | unknown | \- | \- | package\.json:47:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | husky | 8\.0\.3 | unknown | unknown | \- | \- | package\.json:48:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | jasmine | 5\.1\.0 | unknown | unknown | \- | \- | package\.json:49:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | lint\-staged | 15\.1\.0 | unknown | unknown | \- | \- | package\.json:50:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | nock | 13\.3\.8 | unknown | unknown | \- | \- | package\.json:51:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | prettier | 3\.1\.0 | unknown | unknown | \- | \- | package\.json:52:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | ts\-node | 10\.9\.1 | unknown | unknown | \- | \- | package\.json:53:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | typescript | 5\.2\.2 | unknown | unknown | \- | \- | package\.json:54:5 | No verified record exists for this package; do not infer a missing port solely from OHPM name absence\. |
| \. | axios | 1\.6\.2 | ohpm\-release | recommended\-substitute | ohpm:@ohos/axios \(^2\.2\.15, partial\) | node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api | package\.json:35:5 | Evaluate reviewed ohpm substitute @ohos/axios \(^2\.2\.15\) for HarmonyOS 7\.0\.0 \(arkts, API 26\)\. Partial equivalence only; excluded features: node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api\. |

## API assessments

| Location | Module | Path | Status | Rule / Reason | Source | Recommended action |
|---|---|---|---|---|---|---|
| spec/index\.spec\.ts:15:23 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:40:5 | nock | default\.cleanAll | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:41:5 | nock | default\.enableNetConnect | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:46:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:48:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:50:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:60:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:62:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:63:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:70:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:76:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:78:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:79:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:81:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:91:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:96:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:103:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:110:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:118:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:120:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:122:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:136:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:138:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:139:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:141:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:155:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:157:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:158:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:159:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:161:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:175:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:177:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:178:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:179:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:183:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:205:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:207:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:208:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:209:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:211:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:222:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:224:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:225:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:230:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:245:27 | http | default\.Agent | incompatible | arkts\.node\-builtin\.bare\-http | nodejs\-22\.23\.4\-builtins \(https://nodejs\.org/api/http\.html\) | Replace HTTP client/server calls with @kit\.NetworkKit \(@ohos\.net\.http\) or @kit\.RemoteCommunicationKit\. |
| spec/index\.spec\.ts:253:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:255:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:256:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:258:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:266:27 | http | default\.Agent | incompatible | arkts\.node\-builtin\.bare\-http | nodejs\-22\.23\.4\-builtins \(https://nodejs\.org/api/http\.html\) | Replace HTTP client/server calls with @kit\.NetworkKit \(@ohos\.net\.http\) or @kit\.RemoteCommunicationKit\. |
| spec/index\.spec\.ts:273:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:275:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:276:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:278:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:287:26 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:289:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:290:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:292:11 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:306:26 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:308:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:309:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:311:11 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:333:26 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:335:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:336:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:338:11 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:360:26 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:362:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:363:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:365:11 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:388:26 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:390:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:391:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:392:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:394:11 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:419:24 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:421:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:422:17 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:424:9 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:439:26 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:441:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:442:19 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:444:11 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:464:20 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:466:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:467:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:468:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:470:5 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:486:5 | nock | default\.cleanAll | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:491:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:493:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:495:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:500:16 | axios | isAxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:507:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:509:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:510:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:511:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:512:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:515:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:538:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:540:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:541:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:542:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:544:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:565:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:567:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:568:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:569:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:571:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:596:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:598:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:599:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:600:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:601:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:604:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:621:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:623:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:624:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:625:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:626:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:629:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:632:21 | \.\./src/index | linearDelay | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:644:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:646:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:647:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:648:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:649:15 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:652:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:655:21 | \.\./src/index | linearDelay | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:669:5 | nock | default\.cleanAll | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:670:5 | nock | default\.enableNetConnect | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:675:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:676:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:686:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:695:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:696:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:706:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:723:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:724:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:740:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:749:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:750:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:766:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:783:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:784:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:799:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:819:5 | nock | default\.cleanAll | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:820:5 | nock | default\.enableNetConnect | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:825:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:826:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:835:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:850:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:851:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:855:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:874:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:875:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:888:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:903:22 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:904:37 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:912:7 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:932:36 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:935:12 | \.\./src/index | isNetworkError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:939:26 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:942:12 | \.\./src/index | isNetworkError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:946:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:949:12 | \.\./src/index | isNetworkError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:953:12 | \.\./src/index | isNetworkError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:960:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:964:14 | \.\./src/index | isSafeRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:968:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:971:14 | \.\./src/index | isSafeRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:977:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:981:14 | \.\./src/index | isSafeRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:985:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:988:14 | \.\./src/index | isSafeRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:993:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:996:12 | \.\./src/index | isSafeRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1000:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1004:12 | \.\./src/index | isSafeRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1008:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1012:12 | \.\./src/index | isSafeRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1019:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1023:14 | \.\./src/index | isIdempotentRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1027:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1030:14 | \.\./src/index | isIdempotentRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1036:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1040:14 | \.\./src/index | isIdempotentRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1044:29 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1048:14 | \.\./src/index | isIdempotentRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1054:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1057:12 | \.\./src/index | isIdempotentRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1062:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1066:12 | \.\./src/index | isIdempotentRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1071:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1075:12 | \.\./src/index | isIdempotentRequestError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1084:20 | \.\./src/index | exponentialDelay | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1096:20 | \.\./src/index | exponentialDelay | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1107:29 | \.\./src/index | linearDelay | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1120:29 | \.\./src/index | linearDelay | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1134:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1138:18 | \.\./src/index | retryAfter | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1144:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1148:18 | \.\./src/index | retryAfter | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1154:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1160:18 | \.\./src/index | retryAfter | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1166:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1172:18 | \.\./src/index | retryAfter | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1178:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1182:18 | \.\./src/index | retryAfter | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1190:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1193:12 | \.\./src/index | isRetryableError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1197:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1200:12 | \.\./src/index | isRetryableError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1204:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1208:12 | \.\./src/index | isRetryableError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1212:27 | axios | AxiosError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1216:12 | \.\./src/index | isRetryableError | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1222:20 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1227:61 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1247:20 | axios | default\.create | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1249:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1250:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1251:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1252:13 | nock | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| spec/index\.spec\.ts:1264:5 | \.\./src/index | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |
| src/index\.ts:108:10 | is\-retry\-allowed | default | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |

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
| dependency\-edge\-missing | node\_modules/eslint\-plugin\-prettier |
| dependency\-edge\-missing | node\_modules/ts\-node |
| dependency\-edge\-missing | node\_modules/ts\-node |

## OHPM Registry Candidates for Unknown Dependencies (Unreviewed)

No unreviewed OHPM registry matches found for unknown deps.

## Adaptation Gap Leads (Not Found in OHPM Registry)

- Runtime dependencies (1): is\-retry\-allowed
- Tooling devDependencies (16): @types/axios, @types/jasmine, @types/node, @typescript\-eslint/eslint\-plugin, @typescript\-eslint/parser, eslint, eslint\-config\-prettier, eslint\-plugin\-jasmine, eslint\-plugin\-prettier, husky, jasmine, lint\-staged, nock, prettier, ts\-node, typescript
