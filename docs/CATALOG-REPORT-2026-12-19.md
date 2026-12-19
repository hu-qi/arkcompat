# OHPM / npm 样本采集实测索引报告 · 2026-12-19

> 关联问题：[Issue #160](https://github.com/hu-qi/arkcompat/issues/160) · 采集脚本：[`scripts/collect-ohpm-catalog.mjs`](../scripts/collect-ohpm-catalog.mjs) · 数据文件：[`data/catalog/ohpm-npm-sample-index.json`](../data/catalog/ohpm-npm-sample-index.json)
>
> **诚实口径声明**：本文统计反映 2026-12-19 对公开 npm 与 OHPM 注册中心（**同时探测无前缀裸包名与 `@ohos/*` 命名空间**）的元信息存在性探测。所有条目均为 `reviewState: "candidate"`，**不构成**已审阅替代关系（`reviewedMappings: 0`），未命中也**不证明**缺失 HarmonyOS 移植版本。

## 1. 采集汇总

| 指标 | 数值 |
| --- | ---: |
| 种子包总数 | **311** |
| npm 元信息成功观测 | **309**（OHPM 专属包 2 个） |
| 命中 OHPM 候选包（裸名 / `@ohos/*` / 预设 scope） | **80**（较首轮仅查 `@ohos/*` 的 16 个提升 **5 倍**） |
| 未观测到同名/预设候选 | **229** |
| 查询超时/错误 | **2**（`@tanstack/react-query`、`spark-md5`） |
| 已人工审阅并验证的映射 | **0** |

## 2. 按分类统计

| 分类 | 总数 | 命中 OHPM 候选 | 未观测到同名候选 | 查询错误 |
| --- | ---: | ---: | ---: | ---: |
| `compression-encoding` | 25 | 16 | 9 | 0 |
| `crypto` | 32 | 6 | 25 | 1 |
| `date-time` | 14 | 1 | 13 | 0 |
| `harmony-ecosystem` | 3 | 3 | 0 | 0 |
| `http` | 30 | 6 | 24 | 0 |
| `logging-node` | 27 | 1 | 26 | 0 |
| `math-i18n` | 21 | 8 | 13 | 0 |
| `parsing-format` | 48 | 15 | 33 | 0 |
| `search-storage` | 13 | 1 | 12 | 0 |
| `state-framework` | 10 | 1 | 8 | 1 |
| `ui-media` | 21 | 3 | 18 | 0 |
| `utility` | 50 | 15 | 35 | 0 |
| `validation-schema` | 17 | 4 | 13 | 0 |

## 3. 本轮实测观测到的 80 组 OHPM 候选包（按最高下载量降序）

| 分类 | 源包（npm 观测版本） | OHPM 候选包（观测版本） | 最高下载量 | 最高点赞 | 声明许可证 |
| --- | --- | --- | ---: | ---: | --- |
| `harmony-ecosystem` | `@ohos/hypium@1.0.13` | `@ohos/hypium@1.0.30` | 2,537,168 | 10 | Apache-2.0 |
| `harmony-ecosystem` | `@ohos/hamock`（OHPM 专属） | `@ohos/hamock@1.0.0` | 445,441 | 5 | Apache-2.0 |
| `ui-media` | `lottie-web@5.13.0` | `@ohos/lottie@2.0.38` | 388,763 | 56 | MIT |
| `crypto` | `crypto-js@4.2.0` | `@ohos/crypto-js@2.0.6` | 264,119 | 27 | MIT |
| `http` | `axios@1.22.0` | `@ohos/axios@2.2.15` | 232,380 | 335 | MIT |
| `http` | `node-fetch@3.3.2` | `@ohos/axios@2.2.15` | 232,380 | 335 | MIT |
| `compression-encoding` | `pako@3.0.3` | `pako@2.1.0` | 221,559 | 2 | (MIT AND Zlib) |
| `validation-schema` | `reflect-metadata@0.2.2` | `reflect-metadata@0.2.1` | 116,378 | 4 | Apache-2.0 |
| `math-i18n` | `bignumber.js@11.1.5` | `bignumber.js@9.3.0` | 110,358 | 2 | MIT |
| `date-time` | `dayjs@1.11.23` | `dayjs@1.11.13` | 89,459 | 10 | MIT |
| `harmony-ecosystem` | `@pura/harmony-utils`（OHPM 专属） | `@pura/harmony-utils@1.4.2` | 81,760 | 677 | Apache-2.0 |
| `parsing-format` | `protobufjs@8.8.1` | `@ohos/protobufjs@3.0.2` | 74,416 | 3 | BSD 3-Clause |
| `validation-schema` | `class-transformer@0.5.1` | `class-transformer@0.5.1` | 72,969 | 6 | MIT |
| `ui-media` | `chart.js@4.6.3` | `@ohos/mpchart@3.0.31` | 66,220 | 51 | Apache License 2.0 |
| `compression-encoding` | `base64-js@1.5.1` | `base64-js@1.5.1` | 55,787 | 0 | MIT |
| `parsing-format` | `json-bigint@1.0.0` | `json-bigint@1.0.0` | 53,582 | 2 | MIT |
| `utility` | `rxjs@7.8.2` | `rxjs@7.8.2` | 48,717 | 3 | Apache-2.0 |
| `http` | `mqtt@5.18.0` | `@ohos/mqtt@2.0.34` | 48,602 | 31 | EPL-2.0 |
| `utility` | `lodash@4.18.1` | `lodash@4.17.21` | 28,935 | 1 | MIT |
| `validation-schema` | `validator@13.15.35` | `validator@13.15.0` | 26,039 | 0 | MIT |
| `parsing-format` | `sax@2.0.0` | `sax@1.4.1`、`@ohos/sax@1.0.3` | 25,106 | 0 | ISC |
| `compression-encoding` | `ieee754@1.2.1` | `ieee754@1.2.1` | 21,194 | 0 | BSD-3-Clause |
| `compression-encoding` | `buffer@6.0.3` | `buffer@6.0.3` | 21,178 | 0 | MIT |
| `state-framework` | `inversify@8.3.1` | `inversify@7.6.1` | 16,072 | 2 | MIT |
| `compression-encoding` | `js-base64@3.9.10` | `@ohos/base64@2.0.4` | 12,747 | 0 | Apache License 2.0 |
| `compression-encoding` | `snappyjs@0.7.0` | `snappyjs@0.7.0` | 12,400 | 0 | MIT |
| `crypto` | `jsonwebtoken@9.0.3` | `@ohos/jsonwebtoken@1.0.4` | 10,696 | 1 | The MIT License |
| `crypto` | `js-sha256@1.1.0` | `js-sha256@0.11.0` | 10,680 | 0 | MIT |
| `compression-encoding` | `text-encoding@0.7.0` | `text-encoding@0.7.0` | 10,495 | 0 | (Unlicense OR Apache-2.0) |
| `validation-schema` | `jsonschema@1.5.0` | `@ohos/jsonschema@2.0.2` | 9,249 | 1 | MIT |
| `compression-encoding` | `lz4js@0.2.0` | `lz4js@0.2.0` | 7,589 | 0 | ISC |
| `compression-encoding` | `fflate@0.8.4` | `fflate@0.8.2` | 5,999 | 0 | MIT |
| `parsing-format` | `htmlparser2@12.0.0` | `@ohos/htmlparser2@1.0.5`、`htmlparser2@10.0.0` | 5,697 | 8 | MIT License |
| `math-i18n` | `pinyin-pro@3.29.5` | `pinyin-pro@3.26.0` | 5,654 | 0 | MIT |
| `parsing-format` | `commonmark@0.31.2` | `commonmark@1.0.0` | 4,632 | 0 | MIT |
| `compression-encoding` | `jszip@3.10.2` | `@ohos/jszip@1.0.2` | 4,505 | 0 | MIT |
| `compression-encoding` | `tar@8.1.10` | `@ohos/tar@2.0.4` | 4,106 | 0 | Apache License 2.0 |
| `utility` | `eventemitter3@5.0.4` | `eventemitter3@5.0.1` | 4,097 | 0 | MIT |
| `http` | `socket.io-client@4.8.4` | `@ohos/socketio@2.1.5` | 4,016 | 4 | MIT License |
| `parsing-format` | `@xmldom/xmldom@0.9.12` | `@xmldom/xmldom@0.9.8` | 3,765 | 0 | MIT |
| `parsing-format` | `mustache@4.2.0` | `mustache@4.2.0` | 3,541 | 1 | MIT |
| `parsing-format` | `xmldom@0.6.0` | `@ohos/xmldom@2.0.2` | 3,309 | 2 | MIT License |
| `math-i18n` | `decimal.js@10.6.0` | `decimal.js@10.5.0` | 3,088 | 0 | MIT |
| `http` | `url-parse@1.5.10` | `url-parse@1.5.10` | 2,427 | 0 | MIT |
| `utility` | `events@3.3.0` | `events@3.3.0` | 1,983 | 0 | MIT |
| `parsing-format` | `yaml@2.9.1` | `yaml@2.8.0` | 1,659 | 0 | ISC |
| `utility` | `escape-string-regexp@5.0.0` | `escape-string-regexp@4.0.0` | 1,618 | 0 | MIT |
| `crypto` | `js-md5@0.11.0` | `js-md5@0.8.3` | 1,518 | 1 | MIT |
| `math-i18n` | `complex.js@2.4.3` | `complex.js@2.4.2` | 1,506 | 0 | MIT |
| `math-i18n` | `fraction.js@5.3.4` | `fraction.js@5.2.2` | 1,461 | 0 | MIT |
| `utility` | `deepmerge@4.3.1` | `deepmerge@4.2.2` | 1,454 | 0 | MIT |
| `math-i18n` | `mathjs@15.3.0` | `mathjs@14.5.3` | 1,436 | 0 | Apache-2.0 |
| `utility` | `is-plain-object@5.1.0` | `is-plain-object@5.0.0` | 1,231 | 0 | MIT |
| `crypto` | `js-sha1@0.9.0` | `js-sha1@0.7.0` | 1,228 | 0 | MIT |
| `compression-encoding` | `iconv-lite@0.7.3` | `iconv-lite@0.6.3` | 1,183 | 0 | MIT |
| `compression-encoding` | `safer-buffer@2.1.2` | `safer-buffer@2.1.2` | 1,159 | 0 | MIT |
| `utility` | `underscore@1.13.8` | `underscore@1.13.7` | 1,022 | 0 | MIT |
| `utility` | `regenerator-runtime@0.14.1` | `regenerator-runtime@0.14.0` | 994 | 0 | MIT |
| `http` | `stompjs@2.3.3` | `@ohos/stompjs@1.0.2` | 877 | 0 | Apache License 2.0 |
| `parsing-format` | `diff@9.0.0` | `diff@7.0.0` | 755 | 0 | BSD-3-Clause |
| `parsing-format` | `xml2js@0.6.2` | `xml2js@0.6.2` | 744 | 0 | MIT |
| `logging-node` | `path-to-regexp@9.0.1` | `path-to-regexp@8.2.0` | 728 | 0 | MIT |
| `math-i18n` | `tinycolor2@1.6.0` | `tinycolor2@1.6.0` | 628 | 0 | MIT |
| `math-i18n` | `round-to@8.0.1` | `round-to@1.1.0` | 569 | 0 | MIT |
| `search-storage` | `flexsearch@0.8.212` | `@ohos/flexsearch@2.0.1` | 538 | 0 | Apache-2.0 |
| `parsing-format` | `csv-parse@7.0.3` | `csv-parse@7.0.3` | 506 | 0 | MIT |
| `utility` | `lodash.isequal@4.5.0` | `lodash.isequal@4.5.0` | 504 | 0 | MIT |
| `utility` | `lodash.clonedeep@4.5.0` | `lodash.clonedeep@4.5.0` | 497 | 0 | MIT |
| `compression-encoding` | `utf8@3.0.0` | `utf8@3.0.0` | 491 | 0 | MIT |
| `parsing-format` | `csv-stringify@6.9.0` | `csv-stringify@6.9.0` | 482 | 0 | MIT |
| `utility` | `throttle-debounce@5.0.2` | `throttle-debounce@1.0.0` | 431 | 2 | MIT |
| `compression-encoding` | `btoa@1.2.1` | `btoa@1.2.1` | 395 | 0 | (MIT OR Apache-2.0) |
| `utility` | `debounce@4.0.0` | `debounce@1.0.0` | 303 | 1 | Apache-2.0 |
| `crypto` | `nanoid@6.0.2` | `nanoid@5.0.4` | 291 | 0 | MIT |
| `ui-media` | `mammoth@1.13.1` | `@ohos/mammoth@1.0.0` | 157 | 0 | BSD-2-Clause |
| `utility` | `strip-ansi@8.0.0` | `strip-ansi@0.0.1` | 65 | 0 | MIT |
| `utility` | `debug@4.4.3` | `debug@4.1.1` | 54 | 0 | MIT |
| `parsing-format` | `ini@7.0.0` | `ini@0.0.1` | 43 | 0 | ISC |
| `compression-encoding` | `string_decoder@1.4.0` | `string_decoder@1.3.0` | 29 | 0 | MIT |
| `parsing-format` | `json5@2.2.3` | `json5@2.2.3` | 24 | 0 | MIT |

## 4. 关键发现与局限性

1. **裸包名是 OHPM 高频发布形态**：从仅查 `@ohos/*` 扩展到同时探测裸包名后，候选命中从 **16 组** 跃升至 **80 组**，覆盖 `pako`、`dayjs`、`lodash`、`rxjs`、`bignumber.js`、`reflect-metadata`、`class-transformer`、`base64-js`、`validator`、`buffer`、`inversify` 等大量高频库。
2. **多候选并存需人工裁决**：例如 `sax` 与 `htmlparser2` 在 OHPM 上同时存在裸包名与 `@ohos/*` 移植包，须通过 API 差异核查与运行测试确定推荐优先级。
3. **非验证结论**：同名包或候选包（如 `node-fetch -> @ohos/axios`）晋升为 `reviewed` 前必须完成功能覆盖核对与目标运行时验证；详见[知识库扩充指南](KNOWLEDGE-EXPANSION-GUIDE.md)。
4. **查询错误透明度**：2 个包（`@tanstack/react-query`、`spark-md5`）因单次请求超时记为 `lookup-error`，未静默跳过。

## 5. 复现命令

```sh
node scripts/collect-ohpm-catalog.mjs \
  --input data/catalog/seed-packages.json \
  --output data/catalog/ohpm-npm-sample-index.json \
  --concurrency 10 --timeout-ms 7000
```
