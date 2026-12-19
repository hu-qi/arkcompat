# 真实开源项目与高频库扫描实测报告 · 2026-12-19

> 关联问题：[Issue #164](https://github.com/hu-qi/arkcompat/issues/164) · 扫描目标：`HarmonyOS 7.0.0 / arkts / API 26` · 工具版本：`arkcompat 0.1.1`（含 `summarize` 与 8 MiB 锁文件修复 [PR #171](https://github.com/hu-qi/arkcompat/pull/171)）
>
> **诚实口径声明**：
> - 所有扫描均在本地离线完成（`git clone --depth 1`，**不安装依赖、不执行项目脚本**）。
> - 使用快照：`data/rules/harmonyos-6.0-api20-rules.json`（16 条静态边界规则，`releaseRange: >=6.0.0, minApiLevel: 20`）与 `data/knowledge/curated-provenance-snapshot.json`（6 条 `candidate` / 0 条 `reviewed`）。
> - 下表反映的是**静态边界命中与解析覆盖度**，**不代表**真实运行时兼容性或验收准确率（`incompatible` 命中的不少为测试/构建脚本或 Node 专用分支，需结合业务入口人工复核）。

## 1. 实测总览矩阵（9 个真实开源仓库 + 1 个 `.ets` 样例）

| 项目 | Commit | 源文件 | 锁文件覆盖 | 直接依赖 | 锁文件节点 | 依赖边 | API 调用 | `incompatible` | `conditional` | `unknown` (`no-exact-rule`) | 候选库命中 | Limitations |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `arkcompat`（自身） | `8adadcdadb10` | 163 | `pnpm-lockfile-partial` | 11 | 233 | 364 | 4,680 | **1,013** | 14 | 3,653 | 1（`apps/mcp` `zod@4.6.7`） | 165 |
| `axios/axios` | `d0b4227ce75f` | 284 | `npm-lockfile-partial` | 41 | 699 | 1,272 | 10,651 | **314** | 4 | 10,333 | 0 | 53 |
| `colinhacks/zod` | `e3309646b916` | 525 | `pnpm-lockfile-partial` | 34 | 1,275 | 2,697 | 27,521 | **141** | 5 | 27,375 | 1（`zod3 -> npm:zod@3.24.3`） | 90+ |
| `iamkun/dayjs`（PR #171 修复后复扫） | `eafca5bdac74` | 323 | `npm-lockfile-partial` | 30 | **2,013** | **3,792** | 3,425 | **4** | 0 | 3,421 | 0 | 9 |
| `CPF-ApplicationTPC/ohos_axios`（真实鸿蒙 OHPM 仓） | `4565d25c2685` | 138 | `declarations-only` | 5 | 0 | 0 | 3,446 | **34** | 0 | 3,412 | 0 | 105 |
| `markedjs/marked` | `5bdbf062dea4` | 82 | `npm-lockfile-partial` | 23 | 820 | 1,561 | 1,346 | **113** | 7 | 1,226 | 0 | 16 |
| `tj/commander.js` | `6d7d1143f1a6` | 171 | `npm-lockfile-partial` | 10 | 215 | 311 | 4,476 | **20** | 0 | 4,456 | 0 | 15 |
| `expressjs/express` | `43fca52d28a4` | 142 | `declarations-only` | 44 | 0 | 0 | 187 | **12** | 0 | 175 | 0 | 150+ |
| `brix/crypto-js` | `ac34a5a58433` | 105 | `declarations-only` | 10 | 0 | 0 | 3 | **2** | 0 | 1 | 0 | 6 |
| `fixtures/developer/ets-source`（内置 `.ets`） | repo | — | `declarations-only` | 0 | 0 | 0 | 5 | 0 | 0 | 5 | 0 | 10 |

## 2. 重点项目解析与发现

### `iamkun/dayjs`（#170 缺陷修复闭环验证）
- **修复前**：`package-lock.json` 为 `1,519,263` 字节（约 1.45 MiB），超过 1 MiB 单文件上限导致扫描中止。
- **修复后（PR #171）**：完整解析 **2,013 个节点与 3,792/3,792 条依赖边**（`locked: 3,792` / `mismatch: 0` / `missing: 0` / `unsupported: 0`）；API 风险仅 **4 处 `fs`**（其余 3,421 处为 `no-exact-rule`），符合纯 JS 时间库特征。

### `CPF-ApplicationTPC/ohos_axios`（真实 HarmonyOS OHPM 仓库）
- **识别结果**：成功识别 138 个源文件（含 ArkTS `.ets`）与 3,446 处 API 调用；检出 34 处静态边界命中（`globalThis: 20`、`fs: 14`）。
- **主要限制**：`ets-arkui-dsl-not-analyzed`（55）、`module-alias-dataflow-not-analyzed`（25）、`ets-type-check-partially-analyzed`（5）、`mutable-module-binding-not-analyzed`（5）、`nested-manifest-not-analyzed`（3）。
- **解读**：说明真实鸿蒙工程中 `.ets` 文件数量大且 ArkUI DSL / 模块别名数据流是下一步解析器增强重点。另实测排除其内置 Node 测试服务器目录（`--exclude HttpServe`）后，`incompatible` 从 **34 降至 8**（14 处 `fs` 均来自 `HttpServe` 测试桩，剩余 8 处为 `globalThis`）；同时因其根目录下存在工具链用 `package.json` 优先于 `oh-package.json5`，显式暴露了 `ohpm-manifest-not-analyzed` 提示。

### `markedjs/marked` 与 `tj/commander.js`（新增样本）
- **`marked`**：`locked: 1,558` / `missing: 3`；风险命中集中于 `globalThis`（66）、`node:fs/promises`（29）、`fs`（15）、`node:fs`（9）、`child_process`（1）。
- **`commander.js`**：`locked: 309` / `missing: 2`；风险命中集中于 `globalThis`（9）、`child_process`（4）、`node:fs`（4）、`node:child_process`（3）；同时正确跳过 3 处符号链接（`symlink-skipped`）。

### `arkcompat`、`axios/axios`、`colinhacks/zod`、`expressjs/express`、`brix/crypto-js`
- **`arkcompat`**：`locked: 341` / `missing: 21` / `unsupported: 2`；Node CLI 工具仓，`node:fs/promises`（519）、`node:fs`（249）、`node:child_process`（140）。
- **`axios/axios`**：`locked: 1,247` / `missing: 25`；风险主要来自 Node 适配层与测试/构建脚本（`globalThis: 238`、`fs: 61`、`node:fs: 16`）。
- **`colinhacks/zod`**：`locked: 2,622` / `mismatch: 1` / `missing: 73` / `unsupported: 1`；成功将别名依赖 `zod3`（`npm:zod@3.24.3`）解析为 `zod` 并命中候选知识记录。
- **`expressjs/express`**：无锁文件；暴露 **130 处 `mutable-module-binding-not-analyzed`**，表明传统 CommonJS `var` 可变绑定是保守静态分析覆盖瓶颈。
- **`brix/crypto-js`**：无锁文件；核心算法为纯 JS 实现，仅命中 2 处 `globalThis`。

## 3. 生产目录聚焦实测（`--exclude` 降噪前后对比）

针对第 1 节暴露的“全仓扫描把测试与构建脚本计入 `incompatible`”问题，新增 `--exclude test,tests,scripts,fixtures,spikes,__tests__`（[PR #175](https://github.com/hu-qi/arkcompat/pull/175)）后对 5 个项目复测：

| 项目 | 全仓 `API 调用 / incompatible / conditional` | 排除测试与脚本后 `API 调用 / incompatible / conditional` | `incompatible` 降噪幅度 |
| --- | --- | --- | ---: |
| `arkcompat` | `4,856 / 1,064 / 15` | `582 / 72 / 1` | **-93.2%** |
| `axios/axios` | `10,651 / 314 / 4` | `627 / 31 / 0` | **-90.1%** |
| `iamkun/dayjs` | `3,425 / 4 / 0` | `195 / 0 / 0` | **-100%**（4 处 `fs` 均在测试/脚本中） |
| `colinhacks/zod` | `27,521 / 141 / 5` | `3,381 / 87 / 1` | **-38.3%** |
| `markedjs/marked` | `1,346 / 113 / 7` | `217 / 79 / 4` | **-30.1%** |

被排除目录均在报告 `limitations` 中以 `user-excluded-path-not-analyzed` 显式保留，不静默隐匿。

## 4. 传递依赖 OHPM 候选检索实测（`arkcompat catalog --transitive`）

基于 406 包离线索引（`data/catalog/ohpm-npm-sample-index.json`），启用 `--transitive` 同时覆盖直接依赖与锁文件传递节点后（[PR #178](https://github.com/hu-qi/arkcompat/pull/178)），命中率大幅提升（均诚实标注 `reviewedMappings: 0`）：

| 项目 | 去重检索包总数（直接 / 传递） | 命中索引数 | 仅直接依赖 OHPM 候选命中 | 含传递依赖 OHPM 候选命中 |
| --- | --- | ---: | ---: | ---: |
| `iamkun/dayjs` | `1,277`（`30 / 1,247`） | 102 | 0 | **28** |
| `colinhacks/zod` | `1,045`（`34 / 1,011`） | 75 | 0 | **25** |
| `axios/axios` | `644`（`41 / 603`） | 52 | 0 | **20** |
| `markedjs/marked` | `522`（`23 / 499`） | 52 | 1 | **16** |
| `arkcompat` | `232`（`24 / 208`） | 22 | 2 | **7** |

## 5. 实测总结的改进优先级

1. **已闭环**：大锁文件（> 1 MiB）扫描中止问题（[Issue #170](https://github.com/hu-qi/arkcompat/issues/170) / [PR #171](https://github.com/hu-qi/arkcompat/pull/171)）与生产/测试目录分层 `--exclude` 降噪。
2. **规则与知识库覆盖面**：各项目 `unknown` 占比高（如 `zod` 99.5%、`dayjs` 99.9%、`commander` 99.6%）主因是当前仅含 16 条 Node/DOM 静态规则与 6 条候选映射；样本索引扩充见 [Issue #160](https://github.com/hu-qi/arkcompat/issues/160)。
3. **ArkTS `.ets` 与 CommonJS 解析增强**：`ohos_axios` 暴露的 `ets-arkui-dsl` / `module-alias-dataflow` 与 `express` 暴露的 `mutable-module-binding` 值得作为后续专项迭代。

## 6. 复现命令

```sh
# 浅克隆目标仓库（不安装依赖、不执行脚本）
git clone --depth 1 https://gitcode.com/CPF-ApplicationTPC/ohos_axios.git /tmp/ohos_axios

# 运行评估与可读摘要
node apps/cli/dist/index.js assess /tmp/ohos_axios \
  --runtime arkts --release 7.0.0 --api-level 26 \
  --rules data/rules/harmonyos-6.0-api20-rules.json \
  --knowledge data/knowledge/curated-provenance-snapshot.json \
  --as-of 2026-12-19T00:00:00Z \
  --format summary
```
