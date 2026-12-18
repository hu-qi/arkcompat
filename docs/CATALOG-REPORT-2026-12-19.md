# OHPM / npm 样本采集实测索引报告 · 2026-12-19

> 关联问题：[Issue #160](https://github.com/hu-qi/arkcompat/issues/160) · 采集脚本：[`scripts/collect-ohpm-catalog.mjs`](../scripts/collect-ohpm-catalog.mjs) · 数据文件：[`data/catalog/ohpm-npm-sample-index.json`](../data/catalog/ohpm-npm-sample-index.json)
>
> **诚实口径声明**：本文统计仅反映 2026-12-19 对公开 npm 与 OHPM 注册中心的**元信息存在性探测**。所有条目均为 `reviewState: "candidate"`，**不构成**已审阅替代关系（`reviewedMappings: 0`），同名 OHPM 包未命中也**不证明**缺失 HarmonyOS 移植版本。

## 1. 采集汇总

| 指标 | 数值 |
| --- | ---: |
| 种子 npm 包总数 | **222** |
| npm 元信息成功观测 | **222**（100%） |
| 命中 `@ohos/*` 候选 OHPM 包 | **16** |
| 同名/预设 `@ohos/*` 未观测到 | **206** |
| 网络/解析错误 | **0** |
| 已人工审阅并验证的映射 | **0** |

## 2. 按分类统计

| 分类 | 总数 | 命中 OHPM 候选 | 未观测到同名候选 | 查询错误 |
| --- | ---: | ---: | ---: | ---: |
| `compression-encoding` | 14 | 3 | 11 | 0 |
| `crypto` | 24 | 2 | 22 | 0 |
| `date-time` | 10 | 0 | 10 | 0 |
| `http` | 23 | 5 | 18 | 0 |
| `logging-node` | 26 | 0 | 26 | 0 |
| `math-i18n` | 12 | 0 | 12 | 0 |
| `parsing-format` | 30 | 2 | 28 | 0 |
| `search-storage` | 13 | 1 | 12 | 0 |
| `state-framework` | 10 | 0 | 10 | 0 |
| `ui-media` | 21 | 3 | 18 | 0 |
| `utility` | 28 | 0 | 28 | 0 |
| `validation-schema` | 11 | 0 | 11 | 0 |

## 3. 本轮实测观测到的 16 组 OHPM 候选包

| 分类 | npm 包（观测版本） | OHPM 候选包（观测版本） | 下载量 | 点赞 | 声明许可证 |
| --- | --- | --- | ---: | ---: | --- |
| `ui-media` | `lottie-web@5.13.0` | `@ohos/lottie@2.0.38` | 388,724 | 56 | MIT |
| `crypto` | `crypto-js@4.2.0` | `@ohos/crypto-js@2.0.6` | 264,107 | 27 | MIT |
| `http` | `axios@1.22.0` | `@ohos/axios@2.2.15` | 232,375 | 335 | MIT |
| `http` | `node-fetch@3.3.2` | `@ohos/axios@2.2.15`（候选替代） | 232,375 | 335 | MIT |
| `parsing-format` | `protobufjs@8.8.1` | `@ohos/protobufjs@3.0.2` | 74,416 | 3 | BSD 3-Clause |
| `ui-media` | `chart.js@4.6.3` | `@ohos/mpchart@3.0.31` | 66,220 | 51 | Apache License 2.0 |
| `http` | `mqtt@5.18.0` | `@ohos/mqtt@2.0.34` | 48,600 | 31 | EPL-2.0 |
| `compression-encoding` | `js-base64@3.9.10` | `@ohos/base64@2.0.4` | 12,747 | 0 | Apache License 2.0 |
| `crypto` | `jsonwebtoken@9.0.3` | `@ohos/jsonwebtoken@1.0.4` | 10,696 | 1 | The MIT License |
| `parsing-format` | `htmlparser2@12.0.0` | `@ohos/htmlparser2@1.0.5` | 5,697 | 8 | MIT License |
| `compression-encoding` | `jszip@3.10.2` | `@ohos/jszip@1.0.2` | 4,505 | 0 | MIT |
| `compression-encoding` | `tar@8.1.10` | `@ohos/tar@2.0.4` | 4,106 | 0 | Apache License 2.0 |
| `http` | `socket.io-client@4.8.4` | `@ohos/socketio@2.1.5` | 4,016 | 4 | MIT License |
| `http` | `stompjs@2.3.3` | `@ohos/stompjs@1.0.2` | 877 | 0 | Apache License 2.0 |
| `search-storage` | `flexsearch@0.8.212` | `@ohos/flexsearch@2.0.1` | 538 | 0 | Apache-2.0 |
| `ui-media` | `mammoth@1.13.1` | `@ohos/mammoth@1.0.0` | 157 | 0 | BSD-2-Clause |

## 4. 关键局限性与后续工作

1. **命名空间覆盖有限**：本次仅探测了 `@ohos/*` 预设候选名，未覆盖其他第三方 scope（如社区个人/组织发布包或纯 JS 直接兼容包）。
2. **OHPM 全量搜索接口限制**：公开搜索 `POST` 接口包含防重放校验参数，本工具遵守访问边界、仅调用无需鉴权的公开 `GET` 详情接口（`openapi/v1/detail/<pkg>`）与 npm 注册中心接口。
3. **非验证结论**：例如 `node-fetch -> @ohos/axios` 或 `chart.js -> @ohos/mpchart` 属于不同 API 设计，晋升为 `reviewed` 前必须完成功能覆盖核对与目标运行时测试；详见[知识库扩充指南](KNOWLEDGE-EXPANSION-GUIDE.md)。

## 5. 复现命令

```sh
node scripts/collect-ohpm-catalog.mjs \
  --input data/catalog/seed-packages.json \
  --output data/catalog/ohpm-npm-sample-index.json \
  --concurrency 8 --timeout-ms 8000
```
