# Web UI 组件库迁移规划

本文件用于规划如何把当前 `web-ui` 中自行实现的通用交互组件，逐步迁移到成熟、可维护、可访问性更完整的现成库之上。

这份规划关注的是：

- 减少重复造轮子
- 收敛弹层、提示、菜单、表格、树、分栏等通用能力
- 保持当前产品视觉风格基本不变
- 控制迁移风险，避免一次性重写

它不追求：

- 借迁移机会整体改版 UI
- 用重样式组件库直接替换现有视觉系统
- 一次性推翻当前 store、API、领域模型

## 1. 当前问题概览

当前 `web-ui` 已经完成了从原生静态页面到 `Vue 3 + TypeScript + Vite` 的迁移，但仍保留了不少“项目内自造通用组件”：

- 对话框系统：`DialogHost.vue`、`SettingsDialog.vue`、`AdvancedSearchDialog.vue`
- 提示系统：`TooltipAnchor.vue`、`TooltipHost.vue`
- Toast 通知：`ToastStack.vue`
- 右键菜单：`ContextMenu.vue`
- 树控件：`TreeView.vue`、`TreeViewNode.vue`
- 文件表格：`FilesTable.vue`、`FilesTableRow.vue`
- 任务面板浮层：`TasksPanelShell.vue`
- 布局分栏：当前主要还是静态 CSS 布局，尚未使用成熟分栏组件

这些实现目前能工作，但存在几个典型问题：

- 可访问性细节需要项目自己长期维护
- 键盘交互、焦点管理、弹层层级容易继续变复杂
- 表格、树、浮层的交互增强会不断拉高维护成本
- 一些组件本质上不是业务组件，而是通用 UI primitive

## 2. 迁移目标

本次组件库迁移建议达到以下目标：

- 把“通用 UI primitive”迁移到现成库
- 把“领域组件”继续保留在项目内
- 保留当前 CSS token、配色、间距、圆角和布局语言
- 尽量优先选择无样式或低样式侵入方案
- 保持与现有 `Vue 3 + TypeScript + Vite` 技术栈兼容

## 3. 迁移原则

### 3.1 先替换 primitive，再替换复杂容器

优先迁移：

- dialog
- tooltip
- toast
- context menu

这些组件收益高、替换边界清晰、对领域逻辑侵入较小。

之后再迁移：

- table
- tree
- split panes
- drawer / overlay

### 3.2 优先无样式、可组合方案

当前项目强调保持已有视觉语言，因此不建议直接切到强样式 UI 框架。

更合适的方向是：

- 底层交互交给成熟库
- 视觉外观继续由项目自己的 CSS 控制

### 3.3 保留领域组件，替换其底层实现

例如：

- `PathBar`
- `PreviewPanel`
- `ActionBar`
- `TaskList`

这些仍然是本项目特有的文件管理器组件，不建议被通用组件库“直接取代”。

更合理的做法是：

- 保留组件名与业务职责
- 仅替换它们内部依赖的通用 primitive 和状态模型

### 3.4 分阶段逐步落地

不建议一次性同时引入多个大而全 UI 库。

建议优先收敛为一组主选型，再少量补充专项库。

## 4. 推荐库选型

## 4.1 主选型：`Reka UI`

建议把 `Reka UI` 作为本项目通用交互 primitive 的主选型，负责覆盖：

- Dialog / Alert Dialog
- Tooltip
- Context Menu
- Toast
- Select / Checkbox / Switch / Scroll Area 等基础能力

原因：

- 它是面向 `Vue` 的低层 UI 组件库
- 强调可访问性
- 默认无样式，适合沿用现有 CSS 视觉体系
- 组件可渐进引入，不需要一次性重写所有页面

适合替换当前项目中这类“自己维护焦点与弹层逻辑”的组件。

## 4.2 表格选型：`@tanstack/vue-table`

建议把文件列表和后续更复杂的任务列表状态，收敛到 `@tanstack/vue-table`。

它适合负责：

- 排序
- 列定义
- 行选择
- 表头状态
- 未来的过滤、列可见性、虚拟滚动接入

当前文件列表已经自己实现了：

- 排序
- 单选 / 多选 / shift range selection
- 表头交互

这部分继续手写会越来越像“项目内自造表格框架”，适合迁移到成熟表格状态库。

## 4.3 虚拟滚动选型：`vue-virtual-scroller`

建议把大列表场景的滚动性能能力，统一交给 `vue-virtual-scroller`。

适用场景：

- 文件列表
- 树节点较多时的树面板
- 任务列表

当前阶段即使先不立即接入，也建议在新表格 / 新树方案里预留兼容点。

## 4.4 树控件选型：`@grapoza/vue-tree`

建议把当前树视图的基础交互，迁移到 `@grapoza/vue-tree` 或同类低样式树控件上。

原因：

- 当前树组件已经自己维护展开、激活、递归渲染
- 后续如果继续增强键盘导航、ARIA、异步加载、拖拽，会持续放大自维护成本
- 该类树控件更适合承接通用 treeview 语义

当前项目仍保留自己的领域节点映射逻辑，只把渲染与交互外壳迁到库中即可。

## 4.5 分栏选型：`splitpanes`

建议把主工作区、侧边栏、预览区、任务面板这类分栏布局，逐步迁移到 `splitpanes`。

适合解决：

- 左右面板拖拽调宽
- 预览区可折叠 / 可调宽
- 后续任务面板与主面板并存时的空间分配

这比继续完全依赖静态 CSS 更容易演进成桌面文件管理器风格布局。

## 5. 组件迁移映射

## 5.1 可直接替换为库 primitive 的组件

### A. 对话框体系

当前组件：

- `web-ui/src/components/dialogs/DialogHost.vue`
- `web-ui/src/components/dialogs/SettingsDialog.vue`
- `web-ui/src/components/dialogs/AdvancedSearchDialog.vue`

建议迁移为：

- `Reka UI Dialog`
- 危险确认类可使用 `Alert Dialog`

迁移结果：

- `DialogHost` 不再手写焦点管理、ESC、点击遮罩关闭
- `SettingsDialog` 与 `AdvancedSearchDialog` 变成基于标准 dialog primitive 的业务表单
- `prompt / confirm / select` 这套内部 promise dialog 机制仍可保留，但渲染层换成库组件

### B. Tooltip

当前组件：

- `web-ui/src/components/feedback/TooltipAnchor.vue`
- `web-ui/src/components/feedback/TooltipHost.vue`

建议迁移为：

- `Reka UI Tooltip`

迁移结果：

- 去掉全局 tooltip store 对坐标计算的依赖
- 去掉 `mouseenter` / `focusin` 手工控制逻辑
- 每个按钮就地声明 tooltip，行为更直观

### C. Toast

当前组件：

- `web-ui/src/components/feedback/ToastStack.vue`
- `web-ui/src/stores/ui.ts` 中的 toast 队列与定时器管理

建议迁移为：

- `Reka UI Toast`

迁移结果：

- toast 的展示、关闭、无障碍语义由库承接
- 项目只保留 `notifySuccess / notifyError / notifyInfo` 这一层业务 facade

### D. 右键菜单

当前组件：

- `web-ui/src/components/files/ContextMenu.vue`
- `web-ui/src/composables/useContextMenu.ts`

建议迁移为：

- `Reka UI Context Menu`

迁移结果：

- 右键菜单打开、关闭、焦点循环、键盘行为由库负责
- `openContextActionsFor(entry)` 这层业务动作生成逻辑保留

## 5.2 适合迁移到底层状态库的组件

### A. 文件表格

当前组件：

- `web-ui/src/components/files/FilesTable.vue`
- `web-ui/src/components/files/FilesTableRow.vue`

建议迁移为：

- `@tanstack/vue-table`
- 按需要叠加 `vue-virtual-scroller`

迁移方式：

- 保留 `FilesTable` 组件名
- 内部改为 `columnDefs + tableState + rowSelection`
- 项目自己的文件领域数据仍然保持 `VirtualFileEntry`

迁移收益：

- 排序、选择、列状态统一化
- 减少手写表格状态与键盘选择逻辑
- 为后续大目录优化与列扩展打基础

### B. 任务列表

当前组件：

- `web-ui/src/components/tasks/TaskList.vue`
- `web-ui/src/components/tasks/TaskRow.vue`

建议迁移为两种方案之一：

- 简版：继续保留列表 UI，但改为 `vue-virtual-scroller`
- 增强版：迁移到 `@tanstack/vue-table`

建议一期先选简版。

原因：

- 任务列表当前主要是分组展示，不是复杂表格
- 先引入虚拟滚动即可控制列表扩展风险
- 等后续真要做过滤、排序、列展示时，再升级到 table

## 5.3 适合迁移到专用控件的组件

### A. 树视图

当前组件：

- `web-ui/src/components/tree-view/TreeView.vue`
- `web-ui/src/components/tree-view/TreeViewNode.vue`
- `web-ui/src/components/tree-view/TreeViewPanel.vue`

建议迁移为：

- `@grapoza/vue-tree`

迁移方式：

- 保留 `resources`、`files`、`navigation` 这些 store
- 新增 `treeNodeAdapter`，把当前 `ResourceTreeNode` 映射为库树模型
- 保留当前节点点击后触发 `navigateToAgent` / `navigateToPath` 的领域行为

需要注意：

- 当前树里混合了 `agent`、`managed_root`、`directory`
- 这是领域模型，不应交给库决定
- 迁移的是 tree primitive，不是树数据模型

### B. 分栏 / 工作区布局

当前组件：

- `web-ui/src/components/shell/MainWorkspace.vue`
- `web-ui/src/components/shell/SidebarPanels.vue`
- `web-ui/src/components/preview/PreviewPanel.vue`
- `web-ui/src/components/tasks/TasksPanelShell.vue`

建议迁移为：

- `splitpanes`
- 任务面板浮层部分可结合 `Reka UI Dialog` / `Dismissable Layer` 思路

迁移结果：

- 左侧树与主工作区可调宽
- 预览区可做成真正可拖拽分栏
- 后续任务面板可以从“浮层抽屉”演进为“可切换的右侧 pane”

## 5.4 建议继续保留自研的领域组件

以下组件不建议“直接换成现成业务组件”：

- `web-ui/src/components/pathbar/PathBar.vue`
- `web-ui/src/components/pathbar/Breadcrumbs.vue`
- `web-ui/src/components/pathbar/PathInput.vue`
- `web-ui/src/components/actionbar/ActionBar.vue`
- `web-ui/src/components/files/DirectoryFilterInput.vue`
- `web-ui/src/components/preview/PreviewPanel.vue`
- `web-ui/src/components/files/FileTypeIcon.vue`
- `web-ui/src/components/actionbar/ActionIcon.vue`

原因：

- 它们承载的是文件管理器领域交互，不是通用网页表单部件
- 即便使用现成库，也主要是内部引用 `tooltip / dialog / menu / table / split panes`
- 完全换成现成组件并不会显著降低复杂度，反而可能牺牲一致性

## 6. 分阶段实施方案

## 6.1 阶段一：建立 UI primitive 适配层

目标：

- 不直接在页面里散落第三方组件调用
- 先建立本项目自己的 `ui-kit` 封装层

建议新增：

- `src/ui/primitives/dialog/`
- `src/ui/primitives/tooltip/`
- `src/ui/primitives/toast/`
- `src/ui/primitives/menu/`

输出形式建议：

- `AppDialog`
- `AppTooltip`
- `AppToastProvider`
- `AppContextMenu`

这样做的价值：

- 当前先适配 `Reka UI`
- 将来要替换具体库时，影响面可控

## 6.2 阶段二：先迁移高收益 primitive

优先顺序建议：

1. Tooltip
2. Context Menu
3. Dialog
4. Toast

原因：

- 改动面小
- 焦点、可访问性收益立即可见
- 对 store 和 API 几乎没有侵入

## 6.3 阶段三：迁移文件表格

建议步骤：

1. 保持现有视觉 DOM 大致不变
2. 引入 `@tanstack/vue-table` 承接排序与行状态
3. 通过 adapter 把现有 selection store 接到 table state
4. 回归多选、shift 选择、双击打开、右键菜单行为

这一阶段完成后，文件列表的后续维护成本会明显下降。

## 6.4 阶段四：迁移树与分栏

建议步骤：

1. 先迁移树控件渲染层
2. 再引入 `splitpanes`
3. 最后收口 preview / tasks 的布局策略

这样可以避免同时动导航与整体布局，降低回归风险。

## 7. 代码结构建议

建议在 `web-ui/src/` 内增加一层 UI 基础设施目录：

- `src/ui/primitives/`
  - 第三方 primitive 封装
- `src/ui/composites/`
  - 由 primitive 组合而成的中层组件
- `src/features/file-manager/`
  - 当前文件管理器领域组件

迁移目标是形成下面的依赖方向：

- 领域组件依赖 `ui/primitives`
- `ui/primitives` 依赖第三方库
- store / composables 不直接依赖第三方渲染组件

## 8. store 层调整建议

## 8.1 `ui.ts` 应从“组件状态仓库”收敛为“页面 UI 协调层”

当前 `ui.ts` 同时管理：

- tooltip 坐标
- context menu 坐标
- dialog promise
- toast 队列

迁移后建议分拆：

- 保留页面级面板状态：树面板折叠、任务面板开关、预览区开关
- 保留业务通知 facade：`notifyXxx`
- 去掉由组件库已经承接的低层坐标与焦点状态

## 8.2 需要保留的业务能力

迁移到组件库后，以下能力仍应由项目自己掌握：

- 当前选中文件对应哪些动作可用
- 当前右键菜单有哪些业务动作
- 提交表单时怎样校验和触发 API
- 任务列表与文件列表如何联动

也就是说：

- UI primitive 交给库
- command / state / permission 继续留在项目

## 9. 风险与回避策略

## 9.1 风险：库引入过多导致碎片化

回避策略：

- 以 `Reka UI` 为主
- 表格、树、分栏只各引入一个专项库
- 不再额外引入第二套完整组件库

## 9.2 风险：视觉回归过大

回避策略：

- 使用无样式 / 低样式库
- 保留现有 CSS token 与 class naming
- 先包一层 `App*` 组件，不在业务页面直接裸用第三方组件

## 9.3 风险：迁移过程中 store 越改越乱

回避策略：

- 先做 primitive adapter
- 再删旧实现
- 每迁移一类组件就做一次状态收敛

## 9.4 风险：一次性改动过大

回避策略：

- 每类组件单独成批次
- 每批都以“行为回归清单”验收
- 不把 tree、table、layout 放在同一个 PR

## 10. 验收标准

完成迁移后，至少应满足：

- Tooltip、Dialog、Context Menu、Toast 不再依赖手写坐标和焦点细节
- 文件列表排序、选择、打开、右键行为与现在一致
- 树视图展开、激活、切换导航行为与现在一致
- 左右面板与预览区具备更稳定的布局演进能力
- 样式风格仍然明显属于当前产品，而不是默认第三方 UI 风格

## 11. 建议落地顺序

建议最终顺序如下：

1. 引入 `Reka UI`，封装 `AppTooltip`
2. 迁移 tooltip
3. 封装 `AppContextMenu`
4. 迁移右键菜单
5. 封装 `AppDialog`
6. 迁移 settings / search / prompt / confirm
7. 封装 `AppToastProvider`
8. 收敛通知系统
9. 引入 `@tanstack/vue-table`
10. 迁移文件表格
11. 引入 `@grapoza/vue-tree`
12. 迁移树视图
13. 引入 `splitpanes`
14. 迁移工作区布局与预览区
15. 评估是否为任务列表引入虚拟滚动

## 12. 最终结论

这次迁移不应理解为“把当前 Web UI 改成某个现成组件库的默认样子”，而应理解为：

- 保留当前产品化外观
- 把通用交互底座换成成熟库
- 把文件管理器特有能力继续保留在项目内部

从这个角度看，最合适的方案不是“单一大而全组件库替换一切”，而是：

- 用 `Reka UI` 承接通用 primitive
- 用 `@tanstack/vue-table` 承接表格状态
- 用 `@grapoza/vue-tree` 承接树 primitive
- 用 `splitpanes` 承接布局分栏
- 用 `vue-virtual-scroller` 为大数据量场景兜底

这是当前项目在“保留现有视觉一致性”与“停止继续造轮子”之间，相对平衡的一条迁移路线。
