---
title: 快速开始
---

# 快速开始

## 环境要求

- **Node.js `22.13+`**（22 系列）或 **`24.x`**
- 从源码构建需 **pnpm `10.34.9`**（建议 `corepack enable`）

## 方式一：通过 npm 一键运行（推荐）

`@arkcompat/cli` 已内置静态规则（1,266 条）、知识库（18 条）与 OHPM 注册表索引（5,311 个包），无需手动传参即可直接评估项目：

```bash
# 评估项目并输出简体中文 Markdown 报告
npx @arkcompat/cli assess ./my-app \
  --runtime arkts --release 6.0.0 --api-level 20 \
  --format markdown --lang zh-CN > assessment.md

# 或全局安装后使用
npm install -g @arkcompat/cli
arkcompat assess ./my-app --runtime arkts --release 7.0.0 --api-level 26 --cumulative-api-level --format summary --lang zh-CN
```

如需仅生成原始调用清单或使用 `scan` 快捷评估：

```bash
arkcompat scan ./my-app --runtime arkts --release 6.0.0 --api-level 20 --assess --format markdown --lang zh-CN
```

## 方式二：从源码构建

```bash
git clone https://atomgit.com/huqi/arkcompat.git
cd arkcompat
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check
```

## 解释单条发现与检索目录

```bash
# 根据 64 位 finding-id 回溯单条发现证据
node apps/cli/dist/index.js explain fixtures/developer/source-api \
  --finding-id <sha256> --runtime arkts --release 6.0.0 --api-level 20

# 查询特定包在 OHPM 注册表中的候选替代
npx @arkcompat/cli catalog axios --ohpm-registry data/catalog/ohpm-registry-index.json
```

## 退出码

| 退出码 | 含义 |
| --- | --- |
| `0` | 分析或评估执行成功 |
| `1` | 致命错误：stderr 输出稳定诊断，stdout 为空 |

## 接下来

- [CLI 参考](/cli)：全部子命令与 `--lang` / `--assess` / `--exclude` 参数
- [集成入口](/integrations)：MCP Server、Agent Skills（Codex / Claude Code / AtomCode / DevEco Code）、编辑器插件与 CI
