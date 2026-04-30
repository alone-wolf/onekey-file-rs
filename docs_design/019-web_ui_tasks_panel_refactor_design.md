# Web UI Tasks Panel 重构设计

本文件用于沉淀当前 `web-ui` 中 `tasks panel` 的代码分析结论与后续重构路径，目标是在不改变现有核心功能的前提下，降低任务面板的耦合度、重复逻辑和后续演进成本。

本次设计关注的是：

- 梳理当前 `tasks panel` 的代码结构与状态链路
- 识别现阶段的主要设计问题与隐患
- 给出适合当前仓库的分阶段重构方案
- 为后续功能增强（筛选、搜索、操作、虚拟列表、组件库接入）预留稳定边界

本次设计不追求：

- 一次性重写整个任务系统
- 改动后端任务事件协议
- 顺手改版整个 Web UI 视觉风格
- 在本轮设计里引入大型新依赖

## 1. 当前结构梳理

当前 `tasks panel` 的实现，主要由以下几部分组成：

- `web-ui/src/composables/useTaskEvents.ts`
  - 负责在页面挂载时加载任务列表，并建立 WebSocket 事件订阅
- `web-ui/src/stores/tasks.ts`
  - 负责保存任务集合、合并增量事件、排序和基础计数
- `web-ui/src/components/shell/AppShell.vue`
  - 负责 header 中的 tasks 按钮、badge 和面板开关入口
- `web-ui/src/components/tasks/TasksPanelShell.vue`
  - 负责 tasks panel 的整体浮层、选中状态、详情区和部分格式化逻辑
- `web-ui/src/components/tasks/TaskList.vue`
  - 负责按状态分组并渲染任务列表
- `web-ui/src/components/tasks/TaskRow.vue`
  - 负责单行任务摘要展示
- `web-ui/src/styles/components.css`
  - 负责 tasks panel、task row、detail card 等相关样式

整体链路是：

1. 页面初始化时调用 `/api/tasks`
2. 初始任务列表写入 `tasks store`
3. WebSocket 监听 `task.seeded`、`task.status`、`task.error`、`transfer.progress`
4. 事件持续 merge 到 `tasks store`
5. `TasksPanelShell` 从 store 读取排序后的任务并驱动列表与详情显示

## 2. 当前主要问题

## 2.1 容器组件职责过重

`TasksPanelShell.vue` 当前同时承担了：

- 面板开关后的主布局渲染
- 选中任务状态维护
- 当前任务详情计算
- 任务字段格式化
- detail 区块渲染

这导致它已经不是单纯的容器组件，而是“容器 + 展示 + view model 拼装”的混合体。  
如果后续继续加入筛选、搜索、批量清理、失败重试、按 agent 聚合等能力，这个组件会继续膨胀。

## 2.2 展示逻辑分散且重复

当前任务展示相关的辅助逻辑分散在多个组件中：

- `formatKind` 在 `TasksPanelShell.vue` 和 `TaskRow.vue` 各实现了一份
- `TaskRow.vue` 自己决定如何拼接主文案、次文案、传输摘要
- `TasksPanelShell.vue` 自己决定 detail 中如何序列化 `message` 和 `result`
- `TaskList.vue` 自己决定按哪些状态分组

这意味着：

- 同一任务在“列表行”和“详情区”之间缺少统一展示模型
- 后续只要改展示规则，就需要跨多个文件同步修改
- 容易出现列表和详情表达不一致的问题

## 2.3 类型定义重复，缺少统一任务视图类型

当前 `TaskList.vue` 和 `TaskRow.vue` 都手写了较长的一份任务 prop 类型结构，而不是直接复用领域类型或统一 ViewModel 类型。

问题在于：

- 字段一旦扩展，需要修改多个组件
- 组件 prop 类型与 store 内部结构容易逐步漂移
- 后续抽象 `TaskViewModel` 时会增加迁移成本

## 2.4 分组逻辑写在视图层，扩展性差

`TaskList.vue` 当前直接按状态过滤为：

- `running` / `accepted`
- `failed`
- `completed`
- `cancelled`

这虽然能满足当前需求，但其缺点是：

- 分组规则被绑定在列表组件内部
- 很难支持“仅看失败”“按 agent 分组”“最近任务优先”“按 kind 聚类”等变体
- 难以在不改组件结构的前提下引入筛选与排序策略

## 2.5 store 与展示层边界仍不够清晰

`tasks store` 当前同时承担了：

- 任务原始数据归并
- 排序优先级策略
- 活跃/失败计数
- 传输进度字段补齐

这里虽然尚可运行，但后续如果展示策略继续增长，容易把越来越多“面板专属规则”塞回 store。

更理想的边界应当是：

- store 负责领域态与归一化
- panel composable 负责面板视图态
- 组件负责纯展示

## 2.6 样式耦合在全局 CSS 中

当前 tasks panel 相关样式都落在 `web-ui/src/styles/components.css` 中，包含：

- 面板浮层
- 列表分组
- 行级样式
- detail 样式
- 状态 badge

这会带来几个问题：

- 组件层级调整时，样式影响面较大
- tasks panel 难以形成独立边界
- 后续如果迁移到局部样式或组件库 primitive，会增加拆分成本

## 2.7 已存在的具体隐患

除结构问题外，当前实现里还有几个值得在重构过程中顺手修正的点：

- `.task-row + .task-row` 规则较难生效，因为相邻节点实际上是外层 `li`
- `failedTaskCount` 的大小写处理和排序/分组逻辑不完全一致
- `TaskList.vue` 中对状态值使用原样比较，缺少统一 normalization
- `loadTaskList()` 只 merge 不清理，可能保留服务端当前已不存在的旧任务

这些不一定要单独立项，但适合在本次重构中一并收敛。

## 3. 重构目标

本次 `tasks panel` 重构建议达成以下目标：

- 将任务领域态与任务面板视图态拆分
- 为任务列表和详情区建立统一的展示模型
- 将分组、筛选、选中态从组件模板中抽离
- 收敛重复的格式化与摘要逻辑
- 为未来引入更复杂交互保留清晰扩展点
- 尽量保持当前 API、事件协议和用户可见行为稳定

## 4. 设计原则

## 4.1 先收敛 view model，再拆组件

当前最大的维护成本，不是组件数量少，而是展示规则散落。  
因此重构应优先解决：

- 任务展示字段如何统一生成
- 分组和详情如何复用同一份基础逻辑

而不是先机械地把一个组件拆成很多组件。

## 4.2 store 保持领域导向，不堆积面板专属规则

`tasks store` 应以“任务数据归并、状态标准化、基础排序能力”为主，避免继续把 UI 规则往里堆。

例如：

- 任务状态 normalization 适合放 store / helper
- “当前选中的任务是谁”更适合放 panel composable
- “Recent / Failed / Active” 分组更适合放 panel composable 或 helper

## 4.3 组件尽量转为纯展示

建议让组件层尽量变成：

- 传入明确 props
- 发出简单事件
- 不自行拼装复杂领域逻辑

这样后续无论接入组件库、虚拟列表还是做 UI 调整，改动范围都会更可控。

## 4.4 小步重构，避免一次性翻大面

当前任务面板已经接入真实事件流，因此不建议一次性大改。  
更稳妥的方式是：

- 先抽公共 helper / ViewModel
- 再引入 composable
- 再拆壳体与详情区
- 最后再处理样式边界与测试

## 5. 建议目标结构

建议将当前 tasks panel 逐步演进为以下结构：

### A. `tasks store`

职责：

- 保存任务 map
- 归并 REST + WebSocket 事件
- 统一状态 normalization
- 提供基础排序与基础统计

不负责：

- UI 选中态
- 列表分组
- 文案摘要拼装
- detail 展示序列化

### B. `useTasksPanel()`

新增一个面板级 composable，负责：

- `selectedTaskId`
- `currentTask`
- `groupedTasks`
- header 摘要
- 详情面板展示模型

这层是 store 到组件之间的“视图适配层”。

### C. `tasks panel helpers`

建议新增一个 helper 文件，例如：

- `web-ui/src/lib/tasks-panel.ts`

用于统一收敛：

- `formatTaskKind`
- `normalizeTaskStatus`
- `summarizeTaskResult`
- `summarizeTransferProgress`
- `formatTaskContent`
- 状态分组规则

### D. 展示组件分层

建议逐步拆成：

- `TasksPanelShell.vue`
  - 只负责浮层、整体布局、注入 composable
- `TasksPanelHeader.vue`
  - 负责标题、统计、副操作按钮
- `TaskGroupList.vue`
  - 负责渲染分组后的列表
- `TaskListSection.vue`
  - 负责单个分组标题和其下 task rows
- `TaskRow.vue`
  - 保持为纯展示行
- `TaskDetailPanel.vue`
  - 负责当前选中任务的详情展示

最终并不要求一次性拆到最细，但至少应把“列表”和“详情”从 `TasksPanelShell` 中解耦出来。

## 6. 分阶段重构计划

## Phase 1：抽离公共类型与展示辅助函数

目标：

- 先减少重复逻辑和未来改动面

建议动作：

- 提取统一的任务展示辅助函数
- 引入共享的 `TaskItem` / `TaskViewModel` 类型
- 让 `TaskRow.vue` 和 detail 区使用同一套 helper
- 统一状态 normalization 和状态文案

预期收益：

- 先把重复代码收敛掉
- 后续拆组件时阻力更小

## Phase 2：引入 `useTasksPanel()`，收敛面板视图态

目标：

- 把 `TasksPanelShell.vue` 中的状态拼装逻辑移出组件

建议动作：

- 新建 `useTasksPanel()`
- 将 `selectedTaskId`、`currentTask`、`groupedTasks` 移入 composable
- 将 header 摘要、默认选中逻辑、选中失效回退逻辑一并移入

预期收益：

- `TasksPanelShell.vue` 缩成布局壳
- 任务面板的交互状态集中在一个更易测试的位置

## Phase 3：拆分列表区与详情区组件

目标：

- 让 tasks panel 形成更清晰的组件边界

建议动作：

- 抽出 `TaskDetailPanel.vue`
- 视需要抽出 `TasksPanelHeader.vue` 或 `TaskListSection.vue`
- 保持 `TaskRow.vue` 为纯展示组件

预期收益：

- 后续调整列表或详情时影响面更小
- 组件职责更单一，测试更容易补

## Phase 4：收敛 store 边界并修复已知隐患

目标：

- 让 store 只保留领域职责，并修正当前规则不一致问题

建议动作：

- 统一 status normalization
- 修复 `failedTaskCount` 与列表分组规则不一致问题
- 评估 `loadTaskList()` 是否应支持“全量替换 + 增量合并”策略
- 清理与 UI 强绑定的逻辑，避免继续膨胀 store

预期收益：

- 数据层更稳定
- 面板规则不再和 store 相互污染

## Phase 5：样式边界优化

目标：

- 降低 tasks panel 对全局样式文件的耦合

建议动作：

- 将 tasks panel 相关样式逐步集中到单独区域或独立样式文件
- 视情况迁到组件局部样式
- 顺手修复任务行间距等已知样式问题

预期收益：

- 更易演进 UI 结构
- 更利于后续接入组件库 primitive

## Phase 6：补测试与回归验证

目标：

- 确保重构不改变现有行为

建议动作：

- 为 `tasks store` 增加更聚焦的单测
- 为 `useTasksPanel()` 增加分组与选中逻辑单测
- 覆盖传输摘要、结果摘要、状态 normalization
- 在 `web-ui` 下执行 `npm test` 与 `npm run typecheck`

预期收益：

- 后续继续演进 tasks panel 时更安全

## 7. 推荐落地顺序

建议实际执行时按以下顺序推进：

1. Phase 1：先抽 helper 和统一类型
2. Phase 2：再引入 `useTasksPanel()`
3. Phase 3：拆 detail / list 组件
4. Phase 4：收敛 store 规则并修隐患
5. Phase 5：整理样式边界
6. Phase 6：补测试与验证

这样做的优点是：

- 每一步都可单独提交与验证
- 不会一开始就把结构和样式同时打散
- 能在较低风险下持续改善代码可维护性

## 8. 本次设计结论

当前 `tasks panel` 最大的问题，不是功能不够，而是：

- 容器组件过重
- 展示逻辑分散重复
- store / composable / 组件的边界不够清晰
- 样式与结构耦合偏重

因此最合理的重构方向，不是“直接大拆文件”，而是：

- 先统一任务展示模型
- 再抽出面板视图态
- 再逐步把列表、详情和样式边界拆清楚

这条路径最符合当前仓库体量、现有实现复杂度以及后续功能扩展需求。
