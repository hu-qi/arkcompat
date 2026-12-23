---
title: CLI 参考
---

# CLI 参考

所有命令均可通过 `npx @arkcompat/cli <command>`、`arkcompat <command>`（全局安装）或源码 `node apps/cli/dist/index.js <command>` 调用。

## 命令一览

| 命令 | 用途 | 常用参数 |
| --- | --- | --- |
| `assess` | 汇总依赖图、静态 API 规则与知识库替代建议（默认自动加载内置快照） | `--rules`、`--knowledge`、`--as-of`、`--cumulative-api-level`、`--ohpm-registry`、`--exclude`、`--format json\|markdown\|summary`、`--lang en\|zh-CN` |
| `scan` | 生成原始依赖与源码调用清单；加 `--assess` 可直接执行内置评估 | `--assess`、`--exclude`、`--timeout-ms`、`--format json\|markdown\|sarif\|summary`、`--lang en\|zh-CN` |
| `api-rules` | 使用指定规则快照逐条检查 API 兼容性 | `--rules`、`--exclude` |
| `catalog` | 检索项目依赖或单个包在 OHPM/npm 索引中的候选信息 | `--catalog`、`--ohpm-registry`、`--transitive`、`--format markdown\|json` |
| `explain` | 依据 64 位 `finding-id` 回溯单条发现的原始证据 | `--finding-id` |
| `summarize` | 离线将已生成的 `report.json` 汇总为可读摘要 | `--format markdown\|json`、`--lang en\|zh-CN` |

## 多语言报告（`--lang`）

`assess`、`scan` 与 `summarize` 支持 `--lang en`（默认）与 `--lang zh-CN`（或 `--lang zh`），在输出 Markdown 与 Summary 时切换全部标题、表头、状态说明与建议文本：

```bash
arkcompat assess ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown --lang zh-CN > report.zh-CN.md

arkcompat summarize ./report.json --format markdown --lang zh-CN
```

## 常用目标画像（Target Profile）

- **HarmonyOS 6.0 / API 20 基线**：`--runtime arkts --release 6.0.0 --api-level 20`
- **HarmonyOS 7.0 / API 26 累计匹配**：`--runtime arkts --release 7.0.0 --api-level 26 --cumulative-api-level`
- **ArkWeb 运行时**：`--runtime arkweb --release 6.0.0 --api-level 20`
