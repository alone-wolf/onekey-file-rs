# T81-T86: Web UI Tasks Panel 重构任务包

## 状态

- [x] 已完成（2026-04-07）
- 对应设计: `019-web_ui_tasks_panel_refactor_design.md`
- 执行方式: 本文件包含一组顺序执行的子任务，默认按 `T81 -> T86` 推进
- 最终验证:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run test`
  - `cd web-ui && npm run build`

## 目标

将 `docs_design/019-web_ui_tasks_panel_refactor_design.md` 中定义的 `tasks panel` 重构设计，拆解为一组可以直接落地的开发任务，在不改变现有任务事件协议与用户主流程的前提下，逐步完成任务面板的状态分层、组件解耦、展示模型收敛、样式边界优化与验证补齐。

本任务包聚焦以下范围：

- 收敛任务面板的共享类型与展示 helper
- 抽出面板级视图状态 composable
- 拆分列表区与详情区组件边界
- 收敛 `tasks store` 的领域职责并修复当前规则不一致问题
- 降低 tasks panel 对全局样式的耦合
- 补齐关键回归测试与最小文档同步

## 依赖

- `019-web_ui_tasks_panel_refactor_design.md`
- `016-web_ui_tasks_panel_layout_optimization.md`
- `058-web_vue_tasks_events_and_session_resilience.md`
- `061-web_vue_gap_closing_task_pack.md`
- `069-task_panel_events_testing_and_cleanup.md`

## 统一约束

- 不修改当前后端任务 REST / WebSocket 协议字段。
- 不在本任务包中引入新的大型 UI 组件库。
- 优先只改 `web-ui/`，除非测试或类型共享需要最小范围联动。
- 任务面板对用户可见的主行为应保持稳定：打开方式、事件更新、详情查看、完成/失败反馈不能回退。
- 拆分组件时优先先收敛展示模型和边界，不追求一次性做完所有 UI 改版。
- 每个子任务完成后，应在本文件中补充状态与最小验证结果。

## 建议改动范围

- `web-ui/src/components/tasks/*`
- `web-ui/src/composables/*`
- `web-ui/src/stores/tasks.ts`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/lib/*`
- `web-ui/src/types/api.ts`
- `web-ui/src/styles/components.css`
- 如有必要新增：`web-ui/src/**/*.test.ts`

---

## T81: 统一任务展示 helper 与共享类型

### 状态

- [x] 已完成（2026-04-07）

### 目标

先把当前散落在 `TaskRow.vue`、`TaskList.vue`、`TasksPanelShell.vue` 中的重复展示逻辑收敛为共享 helper 和共享类型，降低后续拆组件的阻力。

### 范围

- 提取共享任务展示类型
- 提取任务 kind / status / result / transfer 的展示 helper
- 统一 detail 内容格式化逻辑
- 让 tasks panel 组件复用同一套 helper

### 建议改动

- 新增 `web-ui/src/lib/tasks-panel.ts`
- 视需要新增 `web-ui/src/types/tasks-panel.ts`
- `web-ui/src/components/tasks/TaskRow.vue`
- `web-ui/src/components/tasks/TaskList.vue`
- `web-ui/src/components/tasks/TasksPanelShell.vue`
- `web-ui/src/stores/tasks.ts`

### 实施步骤

1. 提取统一的任务展示辅助函数，例如：
   - `normalizeTaskStatus`
   - `formatTaskKind`
   - `summarizeTaskResult`
   - `summarizeTransferProgress`
   - `formatTaskContent`
2. 提取共享任务展示类型，避免 `TaskList` / `TaskRow` 重复手写 prop 结构。
3. 让 `TaskRow.vue` 与 `TasksPanelShell.vue` 复用同一套 helper。
4. 收敛状态值大小写处理，避免组件层直接写死大小写敏感比较。

### 验收标准

- `TaskRow.vue`、`TaskList.vue`、`TasksPanelShell.vue` 不再各自维护重复格式化函数。
- 任务行与详情区对于 kind / result / transfer 的表达规则保持一致。
- 组件 prop 类型明显缩短，并能复用共享类型。

### 完成说明

- 已新增 `web-ui/src/lib/tasks-panel.ts` 收敛任务展示 helper。
- 已新增 `web-ui/src/types/tasks-panel.ts` 统一 `TaskItem` 类型。
- `TaskRow.vue`、`TaskList.vue`、`TasksPanelShell.vue` 已改为复用共享 helper / 类型。

---

## T82: 抽出 `useTasksPanel()` 面板视图状态

### 状态

- [x] 已完成（2026-04-07）

### 目标

把当前 `TasksPanelShell.vue` 中的选中态、默认选中回退、分组和当前任务计算抽离到独立 composable，让容器组件回到“布局壳”职责。

### 范围

- 新增面板级 composable
- 管理选中任务状态
- 管理任务分组结果
- 管理 header 摘要与当前任务派生数据

### 建议改动

- 新增 `web-ui/src/composables/useTasksPanel.ts`
- `web-ui/src/components/tasks/TasksPanelShell.vue`
- `web-ui/src/components/tasks/TaskList.vue`
- 如有必要补少量 `web-ui/src/stores/tasks.ts`

### 实施步骤

1. 新建 `useTasksPanel()`。
2. 将以下逻辑迁入 composable：
   - `selectedTaskId`
   - `currentTask`
   - 默认选中逻辑
   - 选中项失效后的回退逻辑
   - `groupedTasks`
   - 面板统计摘要
3. 让 `TasksPanelShell.vue` 只消费 composable 暴露的结果。
4. 保持当前交互行为不变。

### 验收标准

- `TasksPanelShell.vue` 不再直接维护大部分任务派生状态。
- 分组、选中与当前任务计算集中在 `useTasksPanel()` 中。
- 面板交互行为与当前版本保持一致。

### 完成说明

- 已新增 `web-ui/src/composables/useTasksPanel.ts`。
- 选中态、分组、当前任务和面板摘要已从 `TasksPanelShell.vue` 移出。

---

## T83: 拆分列表区与详情区组件

### 状态

- [x] 已完成（2026-04-07）

### 目标

在共享 helper 和 composable 稳定后，把 tasks panel 拆成更清晰的展示组件，至少完成“面板壳 / 列表区 / 详情区”的职责解耦。

### 范围

- 抽出详情面板组件
- 视需要抽出 header / section 组件
- 保持 `TaskRow.vue` 为纯展示组件

### 建议改动

- `web-ui/src/components/tasks/TasksPanelShell.vue`
- 新增 `web-ui/src/components/tasks/TaskDetailPanel.vue`
- 视需要新增：
  - `web-ui/src/components/tasks/TasksPanelHeader.vue`
  - `web-ui/src/components/tasks/TaskListSection.vue`
  - `web-ui/src/components/tasks/TaskGroupList.vue`

### 实施步骤

1. 先抽 `TaskDetailPanel.vue`，承接当前详情区内容。
2. 评估是否需要把 header 与分组 section 一并拆出。
3. 保证 `TaskRow.vue` 只负责单行展示，不承担复杂派生逻辑。
4. 校验拆分后 props、emit 和样式层次是否清晰。

### 验收标准

- `TasksPanelShell.vue` 主要负责布局与组合，而不是详情模板堆叠。
- 详情区有独立组件边界。
- 拆分后组件职责清晰，没有引入新的重复展示逻辑。

### 完成说明

- 已新增 `web-ui/src/components/tasks/TaskDetailPanel.vue`。
- `TasksPanelShell.vue` 已缩减为浮层壳体 + 列表 / 详情组合组件。

---

## T84: 收敛 `tasks store` 边界并修复规则不一致

### 状态

- [x] 已完成（2026-04-07）

### 目标

让 `tasks store` 回到领域状态中心的角色，并顺手修复当前 status normalization、计数逻辑和任务列表更新策略中的不一致问题。

### 范围

- 收敛 status normalization
- 修复 active / failed 计数规则一致性
- 评估并修正 `loadTaskList()` 的全量刷新策略
- 清理不应留在 store 的 UI 专属规则

### 建议改动

- `web-ui/src/stores/tasks.ts`
- `web-ui/src/composables/useTaskEvents.ts`
- `web-ui/src/lib/tasks-panel.ts`
- 如有必要补 `web-ui/src/types/api.ts`

### 实施步骤

1. 明确哪些逻辑属于 store：
   - 任务 map 归并
   - 排序基础规则
   - 状态 normalization
   - 基础统计
2. 修复 `failedTaskCount`、任务分组和排序中 status 处理规则不一致的问题。
3. 评估 `loadTaskList()` 是否应改为“以服务端列表为准”的全量替换或受控同步。
4. 保持 `useTaskEvents()` 只做事件路由，不堆叠额外面板规则。

### 验收标准

- status 的大小写与比较规则统一。
- 失败 / 活跃 / 完成统计与列表分组结果一致。
- 初始列表加载后不会长期残留明显的过期任务。

### 完成说明

- `web-ui/src/stores/tasks.ts` 已统一通过 `normalizeTaskStatus` / `isActiveTaskStatus` / `isFailedTaskStatus` 处理状态。
- `loadTaskList()` 已改为先清空再按服务端列表重建，避免长期残留旧任务。

---

## T85: Tasks Panel 样式边界整理与小幅布局修正

### 状态

- [x] 已完成（2026-04-07）

### 目标

在结构稳定后，整理 tasks panel 的样式边界，减少对全局 `components.css` 的耦合，并修复当前面板中已知的小问题。

### 范围

- 收拢 tasks panel 样式
- 修复任务行间距和列表层级样式问题
- 校准列表区 / 详情区 / 响应式布局关系

### 建议改动

- `web-ui/src/styles/components.css`
- 视需要新增：
  - `web-ui/src/styles/tasks.css`
- `web-ui/src/components/tasks/*`

### 实施步骤

1. 梳理 tasks panel 相关 class 的最小边界。
2. 修复当前 `.task-row + .task-row` 规则不易命中的问题。
3. 校准分组列表、详情区、浮层布局和窄屏响应式效果。
4. 若收益明显，可把 tasks 相关样式移动到独立样式文件或局部样式块。

### 验收标准

- tasks panel 样式边界更清晰，结构调整不会牵一发动全身。
- 任务行间距、分组层级和详情区排版稳定。
- 窄屏下 tasks panel 不出现明显布局断裂。

### 完成说明

- 已整理 `web-ui/src/styles/components.css` 中的 tasks panel 相关布局。
- 已修复任务列表项间距规则，改为由 `.task-group-list` 统一控制。
- 已补强浮层、任务行和详情区的最小布局边界。

---

## T86: 测试、回归验证与文档同步

### 状态

- [x] 已完成（2026-04-07）

### 目标

为本次重构补齐最小必要测试和验证闭环，确保结构调整不会带来事件流、分组规则和任务展示回退。

### 范围

- 为 helper / composable / store 补测试
- 做 typecheck / test / build 验证
- 同步必要文档说明

### 建议改动

- 新增或修改：
  - `web-ui/src/lib/*.test.ts`
  - `web-ui/src/composables/*.test.ts`
  - `web-ui/src/stores/*.test.ts`
- 如有必要更新：
  - `web-ui/README.md`
  - 本任务包完成说明

### 建议测试点

- status normalization
- groupedTasks 分组规则
- 默认选中与选中失效回退
- 传输摘要与结果摘要格式化
- 初始任务列表加载与事件增量合并

### 建议验证命令

- `cd web-ui && npm run typecheck`
- `cd web-ui && npm run test`
- `cd web-ui && npm run build`

### 验收标准

- tasks panel 重构后的关键派生逻辑有最小测试覆盖。
- `typecheck`、`test`、`build` 能通过。
- 文档与实现边界一致，不残留明显过时描述。

### 完成说明

- 已新增 `web-ui/src/lib/tasks-panel.test.ts` 覆盖 helper 逻辑。
- 已新增 `web-ui/src/stores/tasks.test.ts` 覆盖任务计数、列表刷新与传输进度归并。
- 已同步更新本任务包中 `T81-T86` 的完成状态与说明。

## 建议实施顺序

1. `T81`
2. `T82`
3. `T83`
4. `T84`
5. `T85`
6. `T86`

## 建议 PR 切分

- PR1: `T81-T82`
- PR2: `T83-T84`
- PR3: `T85-T86`

## 完成后预期结果

完成本任务包后，`tasks panel` 应达到以下状态：

- 共享展示逻辑集中，不再散落在多个组件中
- `TasksPanelShell.vue` 退回容器壳职责
- 列表区与详情区具备清晰组件边界
- `tasks store` 与 panel 视图层职责清晰
- 样式耦合降低，后续继续优化成本更低
- 关键行为具备最小回归测试保护

## 最终验证

- [x] `cd web-ui && npm run typecheck`
- [x] `cd web-ui && npm run test`
- [x] `cd web-ui && npm run build`
