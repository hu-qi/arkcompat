---
title: 能力与限制
---

# 能力与限制

这一页说明「支持什么」和「明确不支持什么」。两条同等重要：把未知当已知，比不做分析更危险。

## 支持的输入

| 类别 | 支持范围 |
| --- | --- |
| npm 锁文件 | `package-lock.json` / `npm-shrinkwrap.json` v2、v3 |
| pnpm 锁文件 | pnpm v9 根 importer / snapshot |
| Yarn 锁文件 | Yarn Classic v1、Yarn Berry v8 |
| Workspace | npm、pnpm、Yarn 的部分 workspace 投影，含 `*` / `**` 与受限的字符类发现 |
| 清单 | 根 `package.json` 的 dependencies / devDependencies / optionalDependencies / peerDependencies |
| 源码 | JS / JSX / TS / TSX / MJS / MTS / CJS / CTS / `.ets` |
| OHPM | `oh-package.json5` 等清单与锁文件的声明区解析 |

声明区间与已安装版本是两回事：工具会把标准 semver 声明与记录版本对照，不一致时显式标为 `mismatch`，但不会把声明推断成实际安装结果。

## 源码分析做到哪一步

- 通过 TypeScript 编译器 API 提取 import / export、动态 import、未被遮蔽的 `require`、import-equals 与类型引用。
- 指向导入符号的调用点与构造点会进入清单，位置是相对路径 + 一基行列号。
- 非字面量动态 import 的模块名为 `null`，不猜测。
- 源码文本与注释不会进入报告。
- `.ets` 获得部分 ArkUI 感知清单：同长度 `struct` 归一化、保守的导入名回退，并为 ArkUI 构造显式列出解析限制。

## 明确不做的事

- 不安装依赖、不执行源码、不运行项目脚本或生命周期钩子。
- 不做通用数据流/返回值分析，不解析动态绑定与全局 API。
- 不做跨 workspace 的安装/链接解析、tag 与非 semver 选择器、extglob 与整段取反。
- 不解析 OHPM 嵌套清单、不推断 SDK 版本与设备行为。
- 默认不加载兼容性规则，因此默认结论一律是 `unknown`，而不是「通过」。
- 不据包名或 OHPM 中同名包的存在给出替代建议。

## 资源上限

| 限制 | 阈值 |
| --- | --- |
| 单文件读取 | 1 MiB |
| 输入总量 | 32 MiB |
| 访问条目 | 10,000 |
| 目录深度 | 64 层 |
| 锁文件记录 | 每表 10,000 条，有效边 20,000 |

超限直接失败，不会把部分结果伪装成完整报告。默认跳过隐藏目录与 `node_modules` / `dist` / `build` / `coverage` / `vendor`，且**不**应用 `.gitignore`，这一点会写进报告的限制字段。

## 安全边界

- 只读本地文件；URL 形态的声明与导入会被脱敏，本地路径型说明符替换为占位标记。
- 报告包含依赖名、模块说明符与相对文件名，分享前请自行复核。
- 扫描一个稳定的 checkout；并发替换目录不在隔离模型内。

完整清单与逐条限制见仓库中的[扫描能力说明](https://github.com/hu-qi/arkcompat/blob/main/docs/SCANNER-SLICE.md)、[源码 API 清单](https://github.com/hu-qi/arkcompat/blob/main/docs/SOURCE-API-INVENTORY.md)与[扫描安全边界](https://github.com/hu-qi/arkcompat/blob/main/docs/SCANNER-SECURITY.md)。
