# ArkCompat assessment report

Target: HarmonyOS 6\.0\.0 / arkts / API 20
Scanner: 0\.1\.1; schema: 0\.1\.0; rules: harmonyos\-6\.0\-api20\-public\-static\-v2\-axios \(043fc9eab256\); knowledge: arkcompat\-developer\-reviewed\-v2\-2026\-12\-22 \(e4c418ca7059, asOf 2026\-12\-22T12:00:00Z\)

## Dependency assessments

| Module | Package | Version | Availability | Classification | Substitute | Limitations | Location | Recommended action |
|---|---|---|---|---|---|---|---|---|
| \. | axios | 1\.21\.1 | ohpm\-release | recommended\-substitute | ohpm:@ohos/axios \(^2\.2\.15, partial\) | node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api | package\.json:6:5 | Evaluate reviewed ohpm substitute @ohos/axios \(^2\.2\.15\) for HarmonyOS 6\.0\.0 \(arkts, API 20\)\. Partial equivalence only; excluded features: node\-http\-agent\-sockets, browser\-xhr\-document\-cookies, legacy\-cancel\-token\-api\. |

## API assessments

| Location | Module | Path | Status | Rule / Reason | Source | Recommended action |
|---|---|---|---|---|---|---|
| src/client\.ts:4:18 | axios | default\.CancelToken\.source | incompatible | arkts\.axios\-default\-cancel\-token | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Migrate axios\.CancelToken\.source\(\) / cancelToken option to AbortController and signal \(pre\-aborted signal verified offline; live abort transport still requires target\-device test\)\. |
| src/client\.ts:5:10 | axios | default\.get | conditional | arkts\.axios\-default\-get\-conditional | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Keep direct axios\.get call when not passing cancelToken/httpAgent/browser cookie options; verify live network transport and target API 20 device behavior\. |
| src/client\.ts:9:18 | axios | CancelToken\.source | incompatible | arkts\.axios\-named\-cancel\-token | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Replace named CancelToken / new CancelToken\(\.\.\.\) with AbortController and pass signal in AxiosRequestConfig; verify live cancellation on target HarmonyOS runtime\. |
| src/client\.ts:10:17 | axios | CancelToken | incompatible | arkts\.axios\-named\-cancel\-token | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Replace named CancelToken / new CancelToken\(\.\.\.\) with AbortController and pass signal in AxiosRequestConfig; verify live cancellation on target HarmonyOS runtime\. |
| src/client\.ts:11:10 | axios | default\.get | conditional | arkts\.axios\-default\-get\-conditional | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Keep direct axios\.get call when not passing cancelToken/httpAgent/browser cookie options; verify live network transport and target API 20 device behavior\. |
| src/client\.ts:16:10 | axios | default\.post | conditional | arkts\.axios\-default\-post\-conditional | axios\-1\.21\.1\-to\-ohos\-axios\-2\.2\.15\-api20\-2026\-12\-13 \(https://github\.com/hu\-qi/arkcompat/blob/main/docs/evidence/axios\-api20\-build\-2026\-12\-13\.json\) | Keep direct axios\.post call when not passing cancelToken/httpAgent/browser cookie options; verify live JSON/HTTPS POST and target API 20 device behavior\. |
| src/client\.ts:20:10 | axios | isCancel | unknown | no\-exact\-rule | \- | No rule matched this API call in the selected snapshot; verify against target HarmonyOS SDK documentation\. |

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
