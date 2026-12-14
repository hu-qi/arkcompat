---
title: CLI 参考
---

# CLI 参考

入口统一为 `node apps/cli/dist/index.js <command>`，执行前需先 `pnpm build`。

## 命令总览

| 命令 | 作用 |
| --- | --- |
| `scan <project>` | 生成确定性兼容性清单，默认 JSON |
| `api-rules <project>` | 用调用方提供的规则快照评估源码 API 观测 |
| `explain <project>` | 在同一 target profile 下解释单条 finding |
| `assess <project>` | 组合扫描、可选规则与可选知识快照，输出评估结果 |
| `knowledge-export <snapshot.json>` | 校验并导出知识库快照的规范化 JSON |
| `ohpm-evidence <capture.json> <package> <version> <observed-at-utc>` | 把 OHPM 抓取记录转成带来源的证据条目 |
| `--version` | 打印版本 |

## 公共参数

| 参数 | 说明 |
| --- | --- |
| `--runtime <arkts\|arkweb\|react-native>` | 目标运行时，必填 |
| `--release <x.y.z>` | 目标系统版本，必填 |
| `--api-level <integer>` | 可选，只能显式传入；不传则报告中不推断 |
| `--timeout-ms <milliseconds>` | 可选，扫描超时预算 |

`scan` 额外支持 `--format json|markdown|sarif`；`assess` 支持 `--format json|markdown`，并可选 `--rules <snapshot.json>` 与 `--knowledge <snapshot.json> --as-of <utc>`（两个知识参数必须成对出现）。

## scan

```bash
node apps/cli/dist/index.js scan <project> \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format json
```

JSON 是唯一事实源，Markdown 与 SARIF 都由同一份清单派生，不改变结论。

## api-rules

```bash
node apps/cli/dist/index.js api-rules <project> \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules fixtures/developer/api-rules/snapshot.json
```

规则必须由调用方显式提供：`0.1.0` 精确快照或 `0.2.0` 版本区间快照。默认 `scan` 不加载任何规则，因此默认结论是 `unknown`。仓库自带一份公开文档依据的 API 20 规则集：`data/rules/harmonyos-6.0-api20-rules.json`。

## explain

```bash
node apps/cli/dist/index.js explain <project> \
  --finding-id <sha256> --runtime arkts --release 6.0.0
```

必须与产生该 finding 时使用完全一致的 target profile，否则得到的是另一个问题的答案。

## assess

```bash
node apps/cli/dist/index.js assess <project> \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --rules fixtures/developer/api-rules/snapshot.json \
  --knowledge fixtures/developer/knowledge/snapshot.json \
  --as-of 2026-11-07T00:00:00Z
```

`--as-of` 是固定的求值时刻，不会用当前时间替代；知识快照过期或不匹配时显式失败，而不是静默给出看似有效的结果。

## knowledge-export

```bash
node apps/cli/dist/index.js knowledge-export fixtures/developer/knowledge/snapshot.json
```

校验 schema 与语义约束后输出规范化 JSON，用于审查知识库内容是否可被工具链接受。

## ohpm-evidence

```bash
node apps/cli/dist/index.js ohpm-evidence <capture.json> axios 1.7.7 2026-12-14T00:00:00Z
```

把一次 OHPM 抓取记录转成带来源与观察时间的证据条目。它记录观察，不据此断言兼容。
