---
title: 集成入口
---

# 集成入口

所有入口共用同一个扫描引擎与同一份报告契约。客户端只做参数解析与呈现，不实现兼容性逻辑。

## CLI

```bash
node apps/cli/dist/index.js scan <project> --runtime arkts --release 6.0.0
```

最基础的入口，也是其它入口最终调用的目标。详见 [CLI 参考](/cli)。

## 本地 Web 查看器

```bash
pnpm web
```

打开 `http://127.0.0.1:4318`，选择一份已生成的 JSON 报告。文件在浏览器内读取，**不会上传**；页面展示目标画像、schema、计数、finding 的证据与限制，支持字面搜索与规则过滤。

需要本地知识元数据查询时，启动时显式指定一个快照：

```bash
node apps/web/server.mjs --port 0 \
  --knowledge-snapshot /absolute/path/to/snapshot.json \
  --knowledge-as-of 2026-11-07T00:00:00Z
```

两个知识参数必须成对出现，快照只加载一次，重启才生效。

## MCP Server

```bash
node apps/mcp/dist/index.js \
  --workspace /absolute/path/to/approved/workspace \
  --allow-report-access
```

进程在 stdin 上等待 MCP 请求，stdout 保留给 JSON-RPC。它提供 `compat.scan`、`compat.explain` 与可选的 `compat.query_knowledge`；后者只有在启动时显式加载快照后才可用，且返回的元数据不生成迁移建议。

## VS Code / Cursor

扩展提供命令 `ArkCompat: Scan Local Workspace`，把 finding 以信息级诊断显示在 Problems，保留规范化 ID 与位置；不自动扫描、不上传、不执行 workspace 脚本。

- 目标参数：`arkcompat.runtime`、`arkcompat.release`、`arkcompat.apiLevel`（0 表示不带 API Level）。
- 可执行 Node 路径必须写在 **User** 设置 `arkcompat.nodePath`，workspace 设置无权指定。

## DevEco Studio

以磁盘安装方式加载插件（`Settings → Plugins → 齿轮 → Install Plugin from Disk`），插件用 IDE 自带的 `tools/node/bin/node` 运行随包携带的 JavaScript CLI。已验证 macOS arm64 + DevEco Studio 26.0.0.865 的加载、扫描与源码跳转；市场上架、签名与自动更新属于后续工作。

## CI

仓库提供复合 action `.github/actions/arkcompat-scan`：在 runner 上构建固定提交的 CLI，扫描已 checkout 的项目，输出规范化 JSON 的路径。

```yaml
- uses: hu-qi/arkcompat/.github/actions/arkcompat-scan@<VERIFIED_FULL_COMMIT_SHA>
  with:
    project: .
    runtime: arkts
    release: "6.0.0"
```

行动项要求 runner 自带受信任的 Node 22.13+/24 与 pnpm 10.34.9；第三方 action 一律按完整 SHA 固定，token 保持只读，不要把它用在不可信输入的 `pull_request_target` 上。

各入口的完整说明见[仓库文档](https://github.com/hu-qi/arkcompat/tree/main/docs)：Web 查看器、MCP、VS Code、DevEco 与 CI action 各有独立页面。
