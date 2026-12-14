---
layout: home

hero:
  name: ArkCompat
  text: HarmonyOS 三方库兼容性扫描与迁移评估
  tagline: 确定性规则 + 版本化知识数据，输出可追溯的兼容性报告
  actions:
    - theme: brand
      text: 快速开始
      link: /getting-started
    - theme: alt
      text: GitHub
      link: https://github.com/hu-qi/arkcompat

features:
  - title: 依赖与源码双向分析
    details: 解析 npm / pnpm / Yarn 锁文件构出部分依赖图，同时用 AST + 符号解析统计 import、require、构造与调用点。
  - title: 显式的目标画像
    details: 运行时（arkts / arkweb / react-native）+ 系统版本 + API Level 组合成 target profile，而不是一个模糊的「鸿蒙」。
  - title: 结论可追溯
    details: 每条 finding 带规则/数据版本与证据位置；无法判定时输出 unknown，静态观测不会被升级成「兼容」。
  - title: 一套引擎，多种入口
    details: CLI、VS Code / Cursor、DevEco Studio、本地 Web 查看器、MCP Server 与 CI action 共用同一个扫描引擎。
---

## 这是什么

ArkCompat 是一个兼容性扫描工具链：它读取你的项目，按目标 HarmonyOS 环境产出可复现、可 diff 的清单，并把「能不能用」这个问题拆成可以被证据回答的小问题。

核心立场是**不做猜测性结论**。包名相同不等于可用，OHPM 里存在同名包也不等于可替代；缺少证据时输出 `unknown`，而不是乐观的 `compatible`。

## 当前状态

v0.1.1 早期预览。报告 schema 为实验性的 0.12.0，默认扫描结论为 `unknown`，替代关系知识库当前只有候选数据。详细范围与验收口径见仓库中的[扫描能力说明](https://github.com/hu-qi/arkcompat/blob/main/docs/SCANNER-SLICE.md)。

## 从这里开始

- [快速开始](/getting-started)：五分钟跑出第一份报告
- [CLI 参考](/cli)：全部子命令与参数
- [能力与限制](/capabilities)：哪些格式支持、哪些明确不做
- [集成入口](/integrations)：编辑器、Web、MCP 与 CI
- [贡献指南](/contributing)：如何提交一个可复现的 Issue 或 PR
