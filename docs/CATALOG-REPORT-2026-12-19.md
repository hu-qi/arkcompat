# OHPM / npm 样本采集实测索引报告 · 2026-12-19

> 关联问题：[Issue #160](https://github.com/hu-qi/arkcompat/issues/160) · 全量图谱脚本：[`scripts/discover-ohpm-registry.mjs`](../scripts/discover-ohpm-registry.mjs) · 样本采集脚本：[`scripts/collect-ohpm-catalog.mjs`](../scripts/collect-ohpm-catalog.mjs)  
> 数据文件：[`data/catalog/ohpm-registry-index.json`](../data/catalog/ohpm-registry-index.json)（5,311/5,311 OHPM 全量索引） · [`data/catalog/ohpm-npm-sample-index.json`](../data/catalog/ohpm-npm-sample-index.json)（1,016 组 npm↔OHPM 交叉样本）
>
> **诚实口径声明**：本文统计反映 2026-12-19 对公开 OHPM 注册中心与 npm 官方源的元信息存在性探测。所有条目均为 `reviewState: "candidate"`，**不构成**已审阅替代关系（`reviewedMappings: 0`），未命中也**不证明**缺失 HarmonyOS 移植版本。

## 0. OHPM 公开注册中心全量索引（5,311 / 5,311 · 100%）

通过合规浏览 `ohpm.openharmony.cn` 全部分页清单（532 页）并调用公开 `GET /oh-package/openapi/v1/detail/<pkg>` 进行广度优先依赖图遍历，已完整收录站点公布的 **5,311** 个公开 OHPM 包元数据：

| 指标 | 数值 | 说明 |
| --- | ---: | --- |
| OHPM 站点公布总量 | **5,311** | `ohpm.openharmony.cn/#/cn/result` 532 页实测总数 |
| 已收录 OHPM 包总数 | **5,311（100.00%）** | [`data/catalog/ohpm-registry-index.json`](../data/catalog/ohpm-registry-index.json) |
| 作用域分布 | **4,129** 作用域 / **1,182** 无前缀 | 覆盖 **832** 个组织/发布者 |
| 依赖/被依赖关系边 | **8,438** | 自动抽取 `dependencies` / `devDependencies` / `dependent` |
| 查询错误数 | **0** | 无超时/解析失败；未绕过 `POST /search` 防重放控制 |
| 已人工审阅并验证映射 | **0** | 全部保持 `reviewState: "candidate"` |

主要活跃组织分布：`@hxa-atpc`（1,373）、`@ohos`（325）、`@bingtang`（220）、`@expo-harmony`（73）、`@hw-agconnect`（70）、`@ohos-rs`（45）、`@abner`（44）、`@nutpi`（43）、`@star_union`（36）、`@types`（35）。主要声明许可证：`Apache-2.0`（2,963）、`MIT`（1,634）、`ISC`（126）、`Apache License 2.0`（101）。

将上述 5,311 个 OHPM 包中的无前缀包与 `@ohos/*` 包名自动交叉回查 `registry.npmjs.org` 后，新增 **610** 个双方均实测存在的交叉候选，推动下节 npm↔OHPM 样本清单扩充至 **1,016** 组、**726** 组命中。

## 1. npm ↔ OHPM 样本采集汇总（1,016 组交叉索引）

| 指标 | 数值 |
| --- | ---: |
| 种子包总数 | **1,016**（首轮 222 → 次轮 406 → 本轮交叉扩充至 1,016） |
| npm 元信息成功观测 | **997**（OHPM 专属包 19 个） |
| 命中 OHPM 候选包 | **726**（较首轮 16 个提升 **45.3 倍**） |
| 未观测到同名/预设候选 | **290** |
| 查询超时/错误 | **0**（0 错误） |
| 已人工审阅并验证的映射 | **0** |

## 2. 按分类统计

| 分类 | 总数 | 命中 OHPM 候选 | 未观测到同名候选 | 查询错误 |
| --- | ---: | ---: | ---: | ---: |
| `compression-encoding` | 32 | 16 | 16 | 0 |
| `crypto` | 42 | 8 | 34 | 0 |
| `date-time` | 20 | 1 | 19 | 0 |
| `harmony-ecosystem` | 19 | 19 | 0 | 0 |
| `http` | 39 | 12 | 27 | 0 |
| `logging-node` | 32 | 1 | 31 | 0 |
| `math-i18n` | 21 | 8 | 13 | 0 |
| `ohpm-crosslinked` | 610 | 610 | 0 | 0 |
| `parsing-format` | 66 | 25 | 41 | 0 |
| `search-storage` | 13 | 1 | 12 | 0 |
| `state-framework` | 15 | 1 | 14 | 0 |
| `ui-media` | 24 | 4 | 20 | 0 |
| `utility` | 65 | 16 | 49 | 0 |
| `validation-schema` | 18 | 4 | 14 | 0 |

## 3. 本轮实测观测到的 116 组 OHPM 候选包（按最高下载量降序）

| 分类 | 源包（npm 观测版本） | OHPM 候选包（观测版本） | 最高下载量 | 最高点赞 | 声明许可证 |
| --- | --- | --- | ---: | ---: | --- |
| `harmony-ecosystem` | `@ohos/hypium@1.0.13` | `@ohos/hypium@1.0.30` | 2,537,287 | 10 | Apache-2.0 |
| `harmony-ecosystem` | `@ohos/hamock`（OHPM 专属） | `@ohos/hamock@1.0.0` | 445,455 | 5 | Apache-2.0 |
| `harmony-ecosystem` | `@ohos/lottie`（OHPM 专属） | `@ohos/lottie@2.0.38` | 388,789 | 56 | MIT |
| `ui-media` | `lottie-web@5.13.0` | `@ohos/lottie@2.0.38` | 388,789 | 56 | MIT |
| `harmony-ecosystem` | `@ohos/crypto-js`（OHPM 专属） | `@ohos/crypto-js@2.0.6` | 264,138 | 27 | MIT |
| `crypto` | `crypto-js@4.2.0` | `@ohos/crypto-js@2.0.6` | 264,138 | 27 | MIT |
| `harmony-ecosystem` | `@ohos/axios`（OHPM 专属） | `@ohos/axios@2.2.15` | 232,387 | 335 | MIT |
| `http` | `axios@1.22.0` | `@ohos/axios@2.2.15` | 232,387 | 335 | MIT |
| `http` | `node-fetch@3.3.2` | `@ohos/axios@2.2.15` | 232,387 | 335 | MIT |
| `compression-encoding` | `pako@3.0.3` | `pako@2.1.0` | 221,570 | 2 | (MIT AND Zlib) |
| `harmony-ecosystem` | `@ohos/imageknife`（OHPM 专属） | `@ohos/imageknife@3.2.10` | 164,842 | 114 | Apache License 2.0 |
| `harmony-ecosystem` | `@ohos/pulltorefresh`（OHPM 专属） | `@ohos/pulltorefresh@3.0.3` | 137,488 | 58 | Apache License 2.0 |
| `validation-schema` | `reflect-metadata@0.2.2` | `reflect-metadata@0.2.1` | 116,385 | 4 | Apache-2.0 |
| `math-i18n` | `bignumber.js@11.1.5` | `bignumber.js@9.3.0` | 110,366 | 2 | MIT |
| `date-time` | `dayjs@1.11.23` | `dayjs@1.11.13` | 89,463 | 10 | MIT |
| `harmony-ecosystem` | `@pura/harmony-utils`（OHPM 专属） | `@pura/harmony-utils@1.4.2` | 81,762 | 677 | Apache-2.0 |
| `parsing-format` | `protobufjs@8.8.1` | `@ohos/protobufjs@3.0.2` | 74,418 | 3 | BSD 3-Clause |
| `validation-schema` | `class-transformer@0.5.1` | `class-transformer@0.5.1` | 72,973 | 6 | MIT |
| `harmony-ecosystem` | `@ohos/gpu_transform`（OHPM 专属） | `@ohos/gpu_transform@1.0.4` | 72,949 | 2 | Apache License 2.0 |
| `ui-media` | `chart.js@4.6.3` | `@ohos/mpchart@3.0.31` | 66,226 | 51 | Apache License 2.0 |
| `harmony-ecosystem` | `@ohos/httpclient`（OHPM 专属） | `@ohos/httpclient@2.0.6` | 57,441 | 29 | Apache License 2.0 |
| `compression-encoding` | `base64-js@1.5.1` | `base64-js@1.5.1` | 55,789 | 0 | MIT |
| `parsing-format` | `json-bigint@1.0.0` | `json-bigint@1.0.0` | 53,585 | 2 | MIT |
| `utility` | `rxjs@7.8.2` | `rxjs@7.8.2` | 48,721 | 3 | Apache-2.0 |
| `http` | `mqtt@5.18.0` | `@ohos/mqtt@2.0.34` | 48,606 | 31 | EPL-2.0 |
| `harmony-ecosystem` | `@ohos/ijkplayer`（OHPM 专属） | `@ohos/ijkplayer@2.0.13` | 47,669 | 24 | LGPLv2.1 or later |
| `harmony-ecosystem` | `@ohos/mmkv`（OHPM 专属） | `@ohos/mmkv@2.0.4` | 42,525 | 10 | BSD 3-Clause Modification |
| `harmony-ecosystem` | `@ohos/disklrucache`（OHPM 专属） | `@ohos/disklrucache@2.0.4` | 39,006 | 3 | Apache License 2.0 |
| `harmony-ecosystem` | `@ohos/videocompressor`（OHPM 专属） | `@ohos/videocompressor@1.0.8` | 35,952 | 6 | Apache-2.0 |
| `harmony-ecosystem` | `@ohos/svg`（OHPM 专属） | `@ohos/svg@2.2.6` | 34,085 | 2 | Apache License 2.0 |
| `harmony-ecosystem` | `@ohos/zxing`（OHPM 专属） | `@ohos/zxing@2.1.6` | 32,836 | 20 | Apache License 2.0 |
| `utility` | `lodash@4.18.1` | `lodash@4.17.21` | 28,939 | 1 | MIT |
| `http` | `mime@4.1.2` | `mime@4.0.7` | 26,989 | 0 | MIT |
| `validation-schema` | `validator@13.15.35` | `validator@13.15.0` | 26,040 | 0 | MIT |
| `parsing-format` | `sax@2.0.0` | `sax@1.4.1`、`@ohos/sax@1.0.3` | 25,109 | 0 | ISC |
| `compression-encoding` | `ieee754@1.2.1` | `ieee754@1.2.1` | 21,196 | 0 | BSD-3-Clause |
| `compression-encoding` | `buffer@6.0.3` | `buffer@6.0.3` | 21,180 | 0 | MIT |
| `state-framework` | `inversify@8.3.1` | `inversify@7.6.1` | 16,076 | 2 | MIT |
| `harmony-ecosystem` | `@ohos/gif-drawable`（OHPM 专属） | `@ohos/gif-drawable@2.1.3` | 14,348 | 0 | Apache License 2.0 |
| `compression-encoding` | `js-base64@3.9.10` | `@ohos/base64@2.0.4` | 12,749 | 0 | Apache License 2.0 |
| `compression-encoding` | `snappyjs@0.7.0` | `snappyjs@0.7.0` | 12,403 | 0 | MIT |
| `harmony-ecosystem` | `@ohos/danmakuflamemaster`（OHPM 专属） | `@ohos/danmakuflamemaster@2.1.3` | 12,043 | 4 | Apache-2.0 |
| `crypto` | `jsonwebtoken@9.0.3` | `@ohos/jsonwebtoken@1.0.4` | 10,697 | 1 | The MIT License |
| `crypto` | `js-sha256@1.1.0` | `js-sha256@0.11.0` | 10,680 | 0 | MIT |
| `compression-encoding` | `text-encoding@0.7.0` | `text-encoding@0.7.0` | 10,496 | 0 | (Unlicense OR Apache-2.0) |
| `validation-schema` | `jsonschema@1.5.0` | `@ohos/jsonschema@2.0.2` | 9,249 | 1 | MIT |
| `parsing-format` | `entities@9.0.0` | `entities@8.0.0` | 8,588 | 0 | BSD-2-Clause |
| `compression-encoding` | `lz4js@0.2.0` | `lz4js@0.2.0` | 7,589 | 0 | ISC |
| `http` | `polka@0.5.2` | `@ohos/polka@1.0.5` | 7,048 | 13 | MIT |
| `harmony-ecosystem` | `@ohos/retrofit`（OHPM 专属） | `@ohos/retrofit@2.0.5` | 6,601 | 12 | Apache License 2.0 |
| `compression-encoding` | `fflate@0.8.4` | `fflate@0.8.2` | 6,000 | 0 | MIT |
| `parsing-format` | `htmlparser2@12.0.0` | `@ohos/htmlparser2@1.0.5`、`htmlparser2@10.0.0` | 5,697 | 8 | MIT License |
| `math-i18n` | `pinyin-pro@3.29.5` | `pinyin-pro@3.26.0` | 5,654 | 0 | MIT |
| `parsing-format` | `domutils@4.1.2` | `domutils@4.0.2` | 5,366 | 0 | BSD-2-Clause |
| `parsing-format` | `commonmark@0.31.2` | `commonmark@1.0.0` | 4,632 | 0 | MIT |
| `compression-encoding` | `jszip@3.10.2` | `@ohos/jszip@1.0.2` | 4,505 | 0 | MIT |
| `parsing-format` | `he@2.0.0` | `he@1.2.0` | 4,501 | 0 | MIT |
| `parsing-format` | `domhandler@6.0.1` | `domhandler@6.0.0` | 4,254 | 0 | BSD-2-Clause |
| `compression-encoding` | `tar@8.1.10` | `@ohos/tar@2.0.4` | 4,106 | 0 | Apache License 2.0 |
| `utility` | `eventemitter3@5.0.4` | `eventemitter3@5.0.1` | 4,097 | 0 | MIT |
| `http` | `socket.io-client@4.8.4` | `@ohos/socketio@2.1.5` | 4,017 | 4 | MIT License |
| `parsing-format` | `@xmldom/xmldom@0.9.12` | `@xmldom/xmldom@0.9.8` | 3,765 | 0 | MIT |
| `parsing-format` | `mustache@4.2.0` | `mustache@4.2.0` | 3,541 | 1 | MIT |
| `parsing-format` | `xmldom@0.6.0` | `@ohos/xmldom@2.0.2` | 3,309 | 2 | MIT License |
| `math-i18n` | `decimal.js@10.6.0` | `decimal.js@10.5.0` | 3,088 | 0 | MIT |
| `http` | `url-parse@1.5.10` | `url-parse@1.5.10` | 2,428 | 0 | MIT |
| `parsing-format` | `@msgpack/msgpack@3.1.3` | `@msgpack/msgpack@3.1.1`、`@ohos/msgpack@1.0.2` | 2,383 | 0 | ISC |
| `parsing-format` | `msgpack-lite@0.2.4` | `@ohos/msgpack@1.0.2` | 2,383 | 0 | ISC License |
| `utility` | `events@3.3.0` | `events@3.3.0` | 1,983 | 0 | MIT |
| `parsing-format` | `postcss@8.5.35` | `postcss@8.5.3`、`@ohos/postcss@1.0.2` | 1,937 | 0 | MIT |
| `http` | `eventsource@5.1.7` | `@ohos/eventsource@2.0.6` | 1,827 | 0 | MIT |
| `parsing-format` | `yaml@2.9.1` | `yaml@2.8.0` | 1,660 | 0 | ISC |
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
| `http` | `amqplib@2.4.4` | `amqplib@0.8.0`、`@ohos/amqplib@1.0.2` | 1,048 | 0 | MIT |
| `utility` | `underscore@1.13.8` | `underscore@1.13.7` | 1,022 | 0 | MIT |
| `parsing-format` | `epubjs@0.3.93` | `@ohos/epublib@2.0.5` | 1,013 | 1 | LGPL-3.0 |
| `utility` | `regenerator-runtime@0.14.1` | `regenerator-runtime@0.14.0` | 994 | 0 | MIT |
| `http` | `stompjs@2.3.3` | `@ohos/stompjs@1.0.2` | 877 | 0 | Apache License 2.0 |
| `ui-media` | `box2d@1.0.0` | `@ohos/box2d@2.0.2` | 772 | 1 | MIT |
| `parsing-format` | `diff@9.0.0` | `diff@7.0.0` | 755 | 0 | BSD-3-Clause |
| `parsing-format` | `xml2js@0.6.2` | `xml2js@0.6.2` | 744 | 0 | MIT |
| `logging-node` | `path-to-regexp@9.0.1` | `path-to-regexp@8.2.0` | 728 | 0 | MIT |
| `math-i18n` | `tinycolor2@1.6.0` | `tinycolor2@1.6.0` | 628 | 0 | MIT |
| `math-i18n` | `round-to@8.0.1` | `round-to@1.1.0` | 569 | 0 | MIT |
| `search-storage` | `flexsearch@0.8.212` | `@ohos/flexsearch@2.0.1` | 538 | 0 | Apache-2.0 |
| `crypto` | `node-asn1`（OHPM 专属） | `@ohos/asn1@1.0.1` | 535 | 1 | MIT |
| `parsing-format` | `csv-parse@7.0.3` | `csv-parse@7.0.3` | 506 | 0 | MIT |
| `utility` | `lodash.isequal@4.5.0` | `lodash.isequal@4.5.0` | 504 | 0 | MIT |
| `utility` | `lodash.clonedeep@4.5.0` | `lodash.clonedeep@4.5.0` | 497 | 0 | MIT |
| `compression-encoding` | `utf8@3.0.0` | `utf8@3.0.0` | 491 | 0 | MIT |
| `parsing-format` | `csv-stringify@6.9.0` | `csv-stringify@6.9.0` | 482 | 0 | MIT |
| `parsing-format` | `flatbuffers@25.9.23` | `@ohos/flatbuffers@1.0.1` | 480 | 0 | Apache-2.0 |
| `utility` | `throttle-debounce@5.0.2` | `throttle-debounce@1.0.0` | 431 | 2 | MIT |
| `compression-encoding` | `btoa@1.2.1` | `btoa@1.2.1` | 395 | 0 | (MIT OR Apache-2.0) |
| `crypto` | `asn1js@4.1.0` | `asn1js@3.0.6` | 328 | 1 | BSD-3-Clause |
| `utility` | `debounce@4.0.0` | `debounce@1.0.0` | 303 | 1 | Apache-2.0 |
| `crypto` | `nanoid@6.0.2` | `nanoid@5.0.4` | 291 | 0 | MIT |
| `ui-media` | `mammoth@1.13.1` | `@ohos/mammoth@1.0.0` | 157 | 0 | BSD-2-Clause |
| `parsing-format` | `togeojson@0.16.0` | `@ohos/togeojson@1.0.0` | 143 | 1 | BSD-2-Clause License |
| `http` | `@microsoft/signalr@11.0.0` | `@ohos/signalr@1.0.0` | 134 | 0 | MIT License |
| `utility` | `strip-ansi@8.0.0` | `strip-ansi@0.0.1` | 65 | 0 | MIT |
| `utility` | `debug@4.4.3` | `debug@4.1.1` | 54 | 0 | MIT |
| `parsing-format` | `ini@7.0.0` | `ini@0.0.1` | 43 | 0 | ISC |
| `utility` | `quick-lru@8.0.0` | `quick-lru@0.0.1` | 38 | 0 | MIT |
| `http` | `is-url@1.2.4` | `is-url@0.0.1` | 30 | 0 | MIT |
| `compression-encoding` | `string_decoder@1.4.0` | `string_decoder@1.3.0` | 29 | 0 | MIT |
| `parsing-format` | `json5@2.2.3` | `json5@2.2.3` | 24 | 0 | MIT |

## 4. 关键发现与局限性

1. **全量 OHPM 样本已就位**：通过分页采集 + `detail` 依赖图发现，已覆盖站点公布的 **5,311 / 5,311（100%）** 个 OHPM 公开包；交叉验证 npm 后，`ohpm-npm-sample-index.json` 达到 **1,016 组**种子、**726 组**命中且 **0 错误**。
2. **多候选并存需人工裁决**：例如 `sax`、`htmlparser2`、`postcss` 等在 OHPM 上同时存在多组移植或裸包名，须通过 API 差异核查与运行测试确定推荐优先级。
3. **非验证结论与边界说明**：所有候选晋升为 `reviewed` 前必须完成功能覆盖核对与目标运行时验证；全仓持续增量同步（例如直接通过 `POST /openapi/v1/search`）仍受公开网关 `204020` 防重放控制限制，规范的官方授权数据源同步流程见 [DECISIONS.md](DECISIONS.md)（D-04）与[知识库扩充指南](KNOWLEDGE-EXPANSION-GUIDE.md)。

## 5. 复现命令

```sh
# 1. 复现 OHPM 全量图谱发现（或加 --resume data/catalog/ohpm-registry-index.json 增量续抓）
node scripts/discover-ohpm-registry.mjs \
  --output data/catalog/ohpm-registry-index.json \
  --concurrency 12 --timeout-ms 10000

# 2. 复现 npm ↔ OHPM 交叉索引采集
node scripts/collect-ohpm-catalog.mjs \
  --input data/catalog/seed-packages.json \
  --output data/catalog/ohpm-npm-sample-index.json \
  --concurrency 12 --timeout-ms 10000
```
