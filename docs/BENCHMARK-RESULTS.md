# ArkCompat 四项指标开发评测 v1

2026-12-15 · [M2 / Issue #4](https://github.com/hu-qi/arkcompat/issues/4) · 修复后引擎 `227a971`（0.1.1）· HarmonyOS 6.0.0 / ArkTS / API 20 静态分析

**42 个判断项，5 组开发数据。** 依赖图 16 项判对，API 12 个正例全部命中，3 个负例无误报。知识库仍为候选状态，11 项全部弃权。四项独立验收成绩均未测得。样本由开发侧编写，包含同一包的多个问题，不能外推到真实项目或合并为一个正确率。

## 修复前后

[原始结果](evidence/benchmark-v1/summary.json)保留在提交 `122cdb2` 及当前目录。案例、标签、规则、候选快照和判定时间未改动。42 项中只有 site-18 由漏报变为命中，API 召回率从 11/12（91.67%）升至 12/12（100%）。该样本直接用于修复，仅能证明回归通过。另见[六条候选记录技术复核](CANDIDATE-REVIEW-2026-12-15.md)。

## 结果

| 指标 | 验收目标 | 开发集实测 | 总数（正/负） | TP | FP | FN | TN | 弃权（正/负） | 判定覆盖率 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| 依赖图 Micro-F1 | ≥80% | 16/16 = 100% | 16（8/8） | 8 | 0 | 0 | 8 | 0（0/0） | 100% |
| 替代推荐精确率 | 100% | 0/0，未定义 | 6（3/3） | 0 | 0 | 3 | 0 | 6（3/3） | 0% |
| 不兼容 API 召回率 | ≥80% | 12/12 = 100% | 15（12/3） | 12 | 0 | 0 | 3 | 0（0/0） | 100% |
| 缺失移植召回率 | ≥80% | 0/1 = 0% | 5（1/4） | 0 | 0 | 1 | 0 | 5（1/4） | 0% |

按类别合并计数后计算 F1 = 2TP/(2TP+FP+FN)、精确率 = TP/(TP+FP)、召回率 = TP/(TP+FN)。判定覆盖率 = (总数−弃权)/总数。正例弃权已计入 FN，负例弃权不计入 TN。每行总数 = TP+FP+FN+TN+负例弃权。所有预测 ID 齐全。分母为零记为 null。推荐为正的比例为 0/6，无法证明推荐正确率。详见[复测汇总](evidence/benchmark-v1-2026-12-15/summary.json)。

## 取样和误差

- **依赖**。按 [npm](../fixtures/developer/npm-graph/package-lock.json) 和 [Yarn Berry](../fixtures/developer/yarn-berry-graph/yarn.lock) 清单与锁文件手工标注，各 8 项。直接依赖 9 项（5 正、4 负），传递依赖 7 项（3 正、4 负）。含嵌套版本、别名、错误版本和错误依赖类型。只评指定元组是否存在，未枚举清单外额外输出或所有未解析边。
- **API**。按[源码](../fixtures/developer/benchmark-v1/api/main.js)与[静态规则](../fixtures/developer/legacy-data/harmonyos-6.0-api20-rules.json)标注位置、模块、成员和调用类型。模块调用命中 6/6，浏览器全局对象 4/4，Buffer 和 process 2/2。局部同名变量误报 0/3。原漏报为第 18 行 `reader("file")`，上一行通过数组取出 `fs.readFileSync`，现可跟踪直接索引数组字面量的调用。动态索引、含展开项或可变数组仍不推断。该文件只扫描，不执行。
- **替代**。按[候选快照](../fixtures/developer/legacy-data/curated-provenance-snapshot.json)的 included/excluded 各取一项，覆盖 axios、crypto-js 和 IAB 各一对能力。输入锁定源版本和目标版本。候选记录未经审阅，6 项均返回 unknown。
- **缺失移植**。按同一快照的候选分类，将 sharp 暂设为唯一正例，axios、crypto-js、IAB 和 dayjs 为负例。zod 原始分类为 unknown，无法赋二值标签，预先排除 1/6。5 个已标注项全部返回 unknown。两项知识评测的标签与预测共用候选资料，只用于检验弃权行为，不能证明实际可替代性或移植缺失。

## 复算

从包含本报告的提交根目录运行。首次使用 Node 22.23.4 和 pnpm 10.34.9。知识判定时间固定为 `2026-12-13T23:59:59Z`，与运行时钟无关。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
out=$(mktemp -d)
node scripts/benchmark-developer.mjs "$out/result"
git diff --no-index -- docs/evidence/benchmark-v1-2026-12-15 "$out/result"
```

[运行脚本](../scripts/benchmark-developer.mjs)先核对[输入 SHA-256](../fixtures/developer/benchmark-v1/inputs.json)，分开读取 cases 和 labels。五组预测均由实际 CLI 产生，评分阶段才将标签传给汇总器。输出为五份逐项预测和一份 summary.json。git diff 无输出且退出码为 0 表示逐字节一致。汇总 SHA-256 为 `b49821cb77ad7f84b84e597632cb633cb7795dc5de70cb3ed376421d667c09a7`。

本次交付的复核条件为输入可追溯、四项完整计数、保留漏报及弃权、[自动复跑](../tests/benchmark-developer.test.ts)一致。独立评测仍需授权数据、非作者标注与复核、冻结版本及隔离标签，再按[独立汇总流程](EVALUATION-HARNESS.md#combine-evaluator-owned-datasets)运行并裁定。不得将本集改标为独立集。
