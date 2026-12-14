---
title: 快速开始
---

# 快速开始

## 环境要求

- Node.js `^22.13.0`（22 系列）或 `^24`
- pnpm `10.34.9`（仓库用 `packageManager` 固定，建议 `corepack enable`）

便携 CLI 与 VSIX **不内嵌 Node**，目标机器须自备上述 Node；DevEco 插件使用 IDE 自带的 `tools/node/bin/node`。

## 从源码构建

```bash
git clone https://github.com/hu-qi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

`pnpm check` 依次执行格式检查、ESLint、生产与测试类型检查、回归测试、JSON Schema 校验、CLI/core 一致性和文档完整性检查。

## 跑出第一份报告

```bash
node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0
```

默认输出 JSON。需要人能读的版本或 CI 可消费的版本：

```bash
node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0 --format markdown > report.md

node apps/cli/dist/index.js scan fixtures/developer/source-api \
  --runtime arkts --release 6.0.0 --format sarif > report.sarif
```

`--runtime` 可选 `arkts` / `arkweb` / `react-native`；`--api-level` 只能显式传入，不会从 release 推断。传入的 release 是扫描上下文，不是 SDK 实测通过的证明。

## 解释单条 finding

报告里每条 finding 都有稳定的 sha256 标识。把它连同同一个 target profile 交给 `explain`，可以得到该结论的规则、证据与限制：

```bash
node apps/cli/dist/index.js explain fixtures/developer/source-api \
  --finding-id <sha256> --runtime arkts --release 6.0.0
```

## 退出码

| 退出码 | 含义 |
| --- | --- |
| `0` | 清单生成成功 —— **不代表**兼容性通过 |
| `1` | 致命错误：stderr 给诊断，stdout 保持为空 |

## 接下来

- [CLI 参考](/cli)：全部子命令与参数
- [能力与限制](/capabilities)：支持的格式、明确不做的部分与资源上限
- [集成入口](/integrations)：编辑器、Web、MCP 与 CI
