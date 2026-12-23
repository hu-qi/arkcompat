---
layout: home

hero:
  name: ArkCompat
  text: HarmonyOS 三方库兼容性扫描与迁移评估
  tagline: 确定性规则 + 版本化知识库 + 多端 Agent 支持，输出可追溯的迁移报告
  actions:
    - theme: brand
      text: 快速开始
      link: /getting-started
    - theme: alt
      text: CLI & Agent 集成
      link: /integrations
    - theme: alt
      text: AtomGit
      link: https://atomgit.com/huqi/arkcompat

features:
  - title: 零执行离线扫描
    details: 解析 npm / pnpm / Yarn / OHPM 声明与锁文件，结合 TypeScript 5.9.3 AST 追踪调用点，不安装依赖、不运行脚本。
  - title: 全版本规则与目录
    details: 内置 1,266 条静态规则（覆盖 API 12–26、68 个 Node 内置模块与 833 个 DOM 全局 API）、18 条知识记录及 5,311 个 OHPM 包索引。
  - title: 开箱即用 + 简体中文报告
    details: 通过 npx @arkcompat/cli assess 一键评估，支持 --lang zh-CN 输出简体中文 Markdown 与摘要报告。
  - title: 原生适配现代 AI Agent
    details: 内置 MCP Server（compat.assess / compat.catalog）与便携 arkcompat-migration Skill，支持 Codex、Claude Code、AtomCode 与 DevEco Code。
---

## 这是什么

ArkCompat 是面向 HarmonyOS（ArkTS / ArkWeb）迁移的离线静态分析工具链：无需执行目标项目代码，即可梳理三方依赖与源码 API 调用，匹配官方 API 版本规则与 NPM↔OHPM 替代方案。

## 当前版本（v0.2.0）

- **npm 包已发布**：`npx @arkcompat/cli` / `npm install -g @arkcompat/cli`
- **内置数据**：1,266 条 API 规则、18 条兼容性知识记录（16 条已核验映射）、5,311 个 OHPM 包与 Top 3,000 npm 包交叉索引
- **发行产物**：见 [AtomGit Releases](https://atomgit.com/huqi/arkcompat/releases/tag/v0.2.0)

## 从这里开始

- [快速开始](/getting-started)：通过 `npx @arkcompat/cli` 五分钟跑出第一份评估报告
- [CLI 参考](/cli)：`assess`、`scan`、`catalog`、`summarize`、`--lang zh-CN` 全参数说明
- [集成入口](/integrations)：VS Code / Cursor、DevEco Studio、Web 查看器、MCP 与 Agent Skills
- [架构与工作流](/architecture)：核心引擎设计与数据流
- [贡献指南](/contributing)：如何参与规则扩充与问题反馈
