# 六条候选记录技术复核 · M2 / #4

2026-12-15，Codex 开发侧复核。[候选快照](../fixtures/developer/legacy-data/curated-provenance-snapshot.json)规范化 SHA-256 为 `90920a1405639e64c6dec7c117e6a5727a0cc3655a66074ad4c8cee951d78c31`。复核 6/6，独立批准 0/6。下表只覆盖指定版本。沿用 [12 月 13 日手机记录](evidence/phone-api26-2026-12-13.json)，实际设备为 API 26，目标 API 20。本轮没有新设备运行。

| npm 输入 → 待评对象 | 证据复核 | 处置及仍需核实的范围 |
| --- | --- | --- |
| axios 1.21.1 → @ohos/axios 2.2.15 | [离线适配器对照](evidence/axios-api20-build-2026-12-13.json) 11/11 事件一致。cancelToken 在目标端类型检查失败 | 保留候选。仅考虑拦截器、JSON、模拟 GET/POST 和预取消的 signal。排除旧取消接口，真实传输仍需验证 |
| crypto-js 4.2.0 → @ohos/crypto-js 2.0.6 | 以 [4 个固定输入](../spikes/harmony-runtime/crypto/Cases.ets) 重新用 Node 原生算法计算，手机记录 20/20 一致 | 优先送审固定向量覆盖的摘要、HMAC 和 AES-CBC 范围。没有随机源、其他模式或安全性结论 |
| dayjs 1.11.23 与 OHPM dayjs 1.11.13 | [两份构建](evidence/dayjs-api20-build-2026-12-13.json)各自与 Node 输出 9/9 一致 | 保留纯 JS 候选。评测集用 1.11.13，npm 实测包为 1.11.23，不能代替同版本 npm 验证。插件和动态语言包待测 |
| @iabtechlabtcf/core 1.5.21 → GitCode 5419aba | [上游和 HAR](evidence/iab-upstream-2026-12-13.json) 对应。[解码](evidence/iab-codec-2026-12-13.json) 5/6 完全一致，unknown-segment 在 Node 抛 TypeError，在手机抛 DecodingError | 暂缓通用编解码推荐。需裁定错误类型差异及可接受的输入域 |
| sharp 0.35.5 → 缺失移植假设 | [检索和构建对照](evidence/missing-port-api20-2026-12-13.json) 中包与属性语法对照均报解析错误，普通 JSON 对照通过 | 保留 unknown。解析失败无法证明不存在移植。需复核异名移植、原生依赖及检索范围 |
| zod 4.6.7 → 未知 | 同一构建记录及手机记录支持 JS 桥接的最小长度正反例 | 保留 unknown。需扩大能力与目标运行时验证，不能从同名检索空结果推定缺失 |

## 可复查边界

运行 `pnpm build` 后执行以下测试，核对 npm 精确版本、手机输入哈希、输出与反例。CryptoJS 的输入摘要来自同一手机记录，数值另行计算。测试不会安装或运行待扫描包。

```sh
pnpm verify:data-snapshots
pnpm exec vitest run tests/{candidate-evidence,phone-probes,missing-port-probe,iab-codec}.test.ts
```

按[数据审阅规则](DATA-PROVENANCE-REGISTER.md)，独立审阅需逐条记录原始证据链接及哈希、源和目标精确版本、实际 SDK 与运行时、包含和排除能力、许可核查、审阅人、时间及结论。仅批准子集时须缩小版本和功能范围。新批准应使用新快照和新评测版本，保留本次冻结的时间和分母。
