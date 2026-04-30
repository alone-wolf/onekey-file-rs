# Repository Instructions

## Workflow Requirement

每次开展开发工作时，都必须遵循统一流程：`plan -> design -> dev -> code -> issue`。

- 每个完整流程循环，都必须先在 `docs_cycles/` 下创建一个独立目录。
- `docs_cycles/` 目录下还必须包含一个顶层 `README.md`，用于索引所有 cycle。
- 循环目录名必须使用“四位序号 + title”的格式，例如：
  - `0001-user-login`
  - `0002-payment-retry`
- 同一循环中的 `plan / design / dev / issue` 文档，必须全部收敛在该循环目录内，避免分散到仓库根部的不同目录。
- 每个循环目录中都必须包含一个 `README.md`，用于说明该循环的目标、范围、状态，并索引该循环内的所有文档。

推荐目录结构如下：

```text
docs_cycles/
  README.md
  0001-some-title/
    README.md
    docs_plan/
      001-task-breakdown.md
    docs_design/
      001-solution-design.md
    docs_dev/
      001-implementation-checklist.md
    docs_issue/
      001-code-review.md
```

## Cycle README Requirement

每个循环目录下的 `README.md` 至少应包含以下内容：

- 循环标题与目标摘要。
- 当前状态，例如 `planning`、`designing`、`developing`、`in-review`、`closed`。
- 范围说明，包括本轮包含与不包含的事项。
- 文档索引，按 `docs_plan/`、`docs_design/`、`docs_dev/`、`docs_issue/` 分类列出相对路径。
- 若某一类文档被跳过，必须在 `README.md` 中明确标注“skip”，并说明跳过原因、适用前提以及是否复用其他循环或既有文档结论。
- 若某一类文档存在多个文件，必须在 `README.md` 中说明拆分方式、各文档职责、建议阅读顺序及相互关系。
- 如有必要，可补充关键决策、代码范围、依赖项、风险和后续动作。

## `docs_cycles` README Requirement

`docs_cycles/README.md` 用于作为所有 cycle 的总索引，至少应包含以下内容：

- cycle 总览，按四位序号顺序列出所有 cycle。
- 每个 cycle 的标题、目标摘要、当前状态和相对路径链接。
- 每个 cycle 的范围边界或一句话说明，帮助读者快速判断应进入哪个 cycle。
- 如有必要，可补充 cycle 之间的前后依赖、继承关系、归档状态和阅读建议。

## Directory Meanings

- `docs_cycles/`
  - 用于集中存放所有流程循环目录，以及顶层索引文件 `README.md`。
- `docs_cycles/README.md`
  - 用于索引所有 cycle，并提供整体导航入口。
- `docs_cycles/<NNNN-title>/README.md`
  - 用于介绍当前循环，并作为该循环文档的总索引页。
- `docs_cycles/<NNNN-title>/docs_plan/`
  - 用于记录“做什么、分几步做、先后顺序是什么”。
- `docs_cycles/<NNNN-title>/docs_design/`
  - 用于记录“为什么这么设计、方案边界是什么、关键取舍是什么”。
- `docs_cycles/<NNNN-title>/docs_dev/`
  - 用于记录“具体怎么落地开发、怎么验证、怎么回归检查”。
- `docs_cycles/<NNNN-title>/docs_issue/`
  - 用于记录“代码与文档静态审查发现的问题、改进建议及处理状态”。

## Step Requirement

- 单个循环内，每类文档的数量允许为 `0..n`，而不是强制恰好一个；但所有偏离“单类单文档”的情况都必须在 `README.md` 中说明。
- `plan`
  - 先在当前循环目录的 `docs_plan/` 中沉淀任务拆分、范围界定、阶段目标、依赖关系和实施顺序。
  - 若当前循环无需单独 `plan` 文档，必须在 `README.md` 中说明跳过原因，并标明所复用的上游依据。
- `design`
  - 再在当前循环目录的 `docs_design/` 中沉淀方案设计、架构决策、交互/数据模型、权衡取舍和验收标准。
  - 若当前循环无需单独 `design` 文档，必须在 `README.md` 中说明跳过原因，并标明所复用的设计依据。
- `dev`
  - 然后在当前循环目录的 `docs_dev/` 中沉淀具体开发执行说明、任务包、联调要点、验证步骤和回归检查项。
  - 若当前循环无需单独 `dev` 文档，必须在 `README.md` 中说明跳过原因，并标明开发执行依据来源。
- `code`
  - 最后才进入实际代码修改；实现必须以当前循环目录中已确认的 `docs_plan/`、`docs_design/`、`docs_dev/` 内容为依据。
- `issue`
  - 代码落成后进入排错阶段，默认由 agent 自动执行一次 `code-review`。
  - `code-review` 属于代码与文档级别的静态审查，不等同于 `test`，也不替代测试执行。
  - 审查发现的问题必须保存到当前循环目录的 `docs_issue/`。
  - 用户提出的进一步改进意见，也必须由 agent 编写对应 issue 文档并保存到当前循环目录的 `docs_issue/`。
  - 若本轮 `issue` 阶段没有形成独立 issue 文档，也必须在 `README.md` 中说明原因，例如“未发现问题”或“问题已合并记录于其他文档”。

## Naming Convention

- 流程循环目录名必须使用四位数字前缀，格式为 `0001-title`、`0002-title`、`0003-title`。
- `title` 应使用简洁、可读、语义明确的英文 kebab-case 表达。
- 每个循环目录下的流程沉淀文档，文件名首部都必须带三位数序号。
- 序号格式统一为 `001-`、`002-`、`003-` 这类三位数字前缀，后面再接语义化名称。
- 该规则适用于各循环目录中的 `docs_plan/`、`docs_design/`、`docs_dev/`、`docs_issue/` 文档。
- `README.md` 属于循环索引文件，不要求添加数字前缀。
- 同一类型目录下若存在多个文档，仍应分别遵循三位数序号命名，例如 `001-...`、`002-...`、`003-...`。
- 示例：
  - `docs_cycles/0001-user-login/README.md`
  - `docs_cycles/0001-user-login/docs_plan/001-task-breakdown.md`
  - `docs_cycles/0001-user-login/docs_plan/002-risk-breakdown.md`
  - `docs_cycles/0001-user-login/docs_design/001-architecture-decision.md`
  - `docs_cycles/0001-user-login/docs_issue/001-code-review-issues.md`

## Execution Notes

- 开始一轮新的开发闭环前，必须先创建新的循环目录和对应 `README.md`。
- `docs_cycles/README.md` 必须随 cycle 的新增、重命名、归档和状态变化保持同步。
- 未完成当前循环的 `plan / design / dev` 文档沉淀前，不应直接开始编码。
- 若某类文档被跳过，则只有在 `README.md` 中完成跳过说明后，才可继续后续阶段。
- 未完成当前循环的 `issue` 阶段审查与 issue 文档沉淀前，不应视为一次完整闭环。
- 编码过程中如果方案、范围或步骤发生变化，必须先同步更新当前循环内对应文档与 `README.md`，再继续实现。
- `README.md` 中的文档索引必须随文档新增、重命名、归档而保持同步。
- 当同类文档新增为多份时，必须同步更新 `README.md` 中的拆分说明与阅读指引。
- issue 阶段若出现新增问题或用户追加意见，必须先更新当前循环的 `docs_issue/` 和 `README.md`，再继续后续处理。
- 除非用户明确要求跳过，否则默认遵循上述流程（含默认 `code-review`）。
- 若当前任务明确属于已有循环的延续，应优先复用原循环目录；若形成新的完整迭代，则创建下一个四位序号目录。
