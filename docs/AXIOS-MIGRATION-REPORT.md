# Axios 迁移评估报告（含 `cancelToken` 类型差异）

2026-12-22 · 关联 Issue：#32（《首轮评审反馈》专项）· 工具：`arkcompat 0.1.1`（`assess`）

## 1. 适用版本与目标环境

| 维度 | 取值 |
| --- | --- |
| 源 npm 包与版本范围 | `axios >=1.0.0 <2.0.0`（实测版本：`1.21.1`） |
| 目标 OHPM 包与版本范围 | `@ohos/axios ^2.2.15`（实测版本：`2.2.15`） |
| 目标运行环境 | `HarmonyOS >=6.0.0 / arkts / API 20` |
| 知识库快照 | `data/knowledge-reviewed/developer-reviewed-v2-snapshot.json`（`reviewer: "huqi"`） |
| 规则快照 | `data/rules-reviewed/harmonyos-6.0-api20-rules-v2.json` |
| 原始验证证据 | [axios-api20-build-2026-12-13.json](evidence/axios-api20-build-2026-12-13.json) |
| CLI 生成报告 | [JSON](evidence/axios-migration-report-2026-12-22.json) · [Markdown](evidence/axios-migration-report-2026-12-22.md) |

## 2. 分类迁移建议

### 2.1 可直接保留的调用（离线适配器 11/11 事件一致，建议保留并在目标端复测网络）

在**不使用** `cancelToken`、Node `http.Agent`/socket 或浏览器 XHR cookie 的前提下，以下能力经 `axios@1.21.1` 与 `@ohos/axios@2.2.15` 离线事件对照（`request` → `adapter:get/post` → `json:true` → `response` → `cancel:true`）全部一致：

- 基础 `axios.get` / `axios.post` 调用（不含旧版 `cancelToken` 选项）
- 请求/响应拦截器（`interceptors`）
- JSON 请求体与响应转换（`json-transform`）
- 预取消的 `AbortController` / `signal`（`abort-signal-cancellation`）

> 在规则 v2 中，`axios.get` / `axios.post` 标记为 `conditional`（低风险、需复核传输层），而不是盲目声称“100% 生产等价”。

### 2.2 必须改造的调用（类型检查失败）

| 旧版调用模式 | 规则 ID | 分类 / 严重度 | 类型检查证据 | 改造方案 |
| --- | --- | --- | --- | --- |
| `axios.CancelToken.source()` | `arkts.axios-default-cancel-token` | `incompatible` / `high` | DevEco code **`10505001`**：`Property 'cancelToken' does not exist on type 'AxiosRequestConfig<any>'.` | 改用 `AbortController` 与 `signal` 选项；避免向 `AxiosRequestConfig` 传入 `cancelToken` |
| `CancelToken.source()` / `new CancelToken(...)` | `arkts.axios-named-cancel-token` | `incompatible` / `high` | 同上（code `10505001`） | 同上，替换具名导入 `CancelToken` 为 `AbortController` / `signal` |

同时在知识库 v2 快照中，已将 `legacy-cancel-token-api` 加入 `npm.axios.to.ohos-axios.api20` 的 `features.excluded`，确保任何声明依赖旧取消接口的替换评估会被拒绝（返回 `negative`）。

### 2.3 仍保留未知的项与缺失验证

| 项目 | 当前状态 | 缺失的验证 |
| --- | --- | --- |
| `axios.isCancel(error)` | `unknown`（`no-exact-rule`） | 未对比 `AbortError` 与旧 `CancelToken` 错误对象在 `@ohos/axios@2.2.15` 上的返回值语义 |
| 真实网络 GET / POST / HTTPS / TLS 证书校验 | 未验证（仅离线适配器对照） | 需在目标 API 20 真机上跑真实 HTTP/HTTPS 请求、超时、重定向、证书校验 |
| 进行中请求的实时中止（in-flight abort） | 未验证（仅测预取消 `signal`） | 需在真实网络请求途中调用 `controller.abort()` 并核对事件与异常类型 |
| `node-http-agent-sockets` | 已排除（不支持） | Node.js 原生 socket/agent，ArkTS 运行时无对应能力 |
| `browser-xhr-document-cookies` | 已排除（不支持） | 浏览器 `document.cookie` / XHR 语义，ArkTS 非浏览器容器 |
| 流式响应、表单上传、并发连接池 | 未验证（`unknown`） | 需新增专项用例与目标 API 20 真机运行证据 |

## 3. 复现命令

```sh
pnpm build
node apps/cli/dist/index.js assess fixtures/developer/axios-migration \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules data/rules-reviewed/harmonyos-6.0-api20-rules-v2.json \
  --knowledge data/knowledge-reviewed/developer-reviewed-v2-snapshot.json \
  --as-of 2026-12-22T12:00:00Z --format markdown
```
