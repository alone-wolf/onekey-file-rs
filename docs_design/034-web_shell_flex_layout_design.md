# Web Shell Flex 布局改造设计

## 1. 设计目标

本设计用于支撑 `web-ui` 壳层级布局从多层 `grid` 结构收敛为 `flex` 结构，解决 `Preview Panel` 在中间断点隐藏后 `Files Panel` 右侧仍留空的问题，并降低后续维护壳层响应式布局的复杂度。

核心目标：

- 将壳层级“一维主从关系”统一改为 `flex`；
- 保留组件内部天然二维排版的 `grid`；
- 解耦断点规则与面板显隐状态；
- 维持既有交互和视觉层级不变。

## 2. 适用边界

### 2.1 纳入 flex 化的壳层容器

本次纳入以下壳层容器：

- `app-shell-frame`
  - 管理 `shell-header` 与 `shell-content` 的上下关系；
- `manager-layout`
  - 管理左侧 `Tree View` 栏与右侧主工作区的左右关系；
- `workspace-column`
  - 管理 `PathBar` 与文件工作区的上下关系；
- `workspace-grid-shell`
  - 管理 `Files Panel` 与 `Preview Panel` 的左右关系。

这些区域都属于一维流式分配，使用 `flex` 可以更直接表达“固定区 + 弹性区”的关系。

### 2.2 保留 grid 的组件内部排版

以下类型仍保留 `grid`，不做一刀切替换：

- 键值对或元信息对齐；
- 卡片列表或自适应卡片网格；
- 表单双列布局；
- 图标与文本的局部二维对齐；
- 对话框内部字段排版；
- 树节点行中需要列对齐的局部结构。

这些区域更依赖二维轨道或网格对齐，保留 `grid` 更清晰。

## 3. 布局模型

### 3.1 AppShell 纵向壳层

`app-shell-frame` 改为纵向 `flex`：

- `shell-header`
  - `flex: 0 0 auto`
  - 保持顶部固定内容高度；
- `shell-content`
  - `flex: 1 1 auto`
  - `min-height: 0`
  - 承载文件管理主区域并允许内部滚动约束生效。

这样可以直接表达“顶部 header + 剩余内容区”，无需 `grid-template-rows: auto minmax(0, 1fr)`。

### 3.2 Manager 左右壳层

`manager-layout` 改为横向 `flex`：

- 默认方向：`row`；
- `sidebar-column`
  - `flex: 0 0 280px`
  - 承载左侧 `Tree View`；
- `workspace-column`
  - `flex: 1 1 auto`
  - `min-width: 0`
  - 承载 `PathBar` 与文件工作区。

当 `Tree View` 隐藏时，`SidebarPanels` 不渲染，`workspace-column` 依赖 `flex: 1` 自然占满，无需额外 `manager-layout--tree-hidden` 去回填 grid 列。

### 3.3 Workspace 纵向壳层

`workspace-column` 改为纵向 `flex`：

- `PathBar`
  - 由自身卡片高度决定；
- `FilesPanel`
  - 作为剩余内容区，`flex: 1 1 auto`
  - `min-height: 0`
  - 保持文件列表与预览区能在固定高度壳层内正确滚动。

这替代当前 `grid-template-rows: auto minmax(0, 1fr)`。

### 3.4 Files / Preview 工作区

保留现有类名 `workspace-grid-shell` 以降低模板改动面，但将其内部布局模型改为 `flex`。

默认状态：

- 容器
  - `display: flex`
  - `align-items: stretch`
  - `gap: var(--space-4)`
  - `min-height: 0`
- `files-panel`
  - `flex: 1 1 auto`
  - `min-width: 0`
- `preview-panel`
  - `flex: 0 0 320px`
  - `min-width: 0`

中间断点：

- `preview-panel`
  - `flex-basis: 300px`

小屏断点：

- 容器切换为 `flex-direction: column`；
- `preview-panel` 改为 `flex: 0 0 auto` 或等价约束，避免固定宽度挤压主区；
- 继续让 `files-panel` 占据主内容空间。

当 `Preview Panel` 隐藏时，`PreviewPanel` 组件不渲染，`files-panel` 自动占满横向空间；`workspace-grid-shell--preview-hidden` 不再需要承担布局列定义职责。

## 4. 响应式策略

### 4.1 桌面宽度

桌面宽度下：

- `manager-layout` 横向排列；
- 左侧树固定基础宽度；
- 主工作区弹性填充；
- `Files Panel` 与 `Preview Panel` 横向排列；
- 预览侧栏使用桌面宽度。

### 4.2 中间宽度

中间宽度下：

- `manager-layout` 可继续按现有策略让左侧树与主工作区纵向堆叠；
- `Files Panel` 与 `Preview Panel` 仍可横向排列；
- `Preview Panel` 使用更窄的基础宽度；
- 面板隐藏仅通过条件渲染体现，不再依赖额外列定义覆盖。

### 4.3 小屏宽度

小屏宽度下：

- 左侧树与主工作区保持纵向堆叠；
- `Files Panel` 与 `Preview Panel` 改为纵向堆叠；
- 防止 `Preview Panel` 固定宽度引发横向滚动；
- 保持动作栏现有横向滚动与换行策略。

## 5. 状态与类名设计

### 5.1 Tree View 显隐

保持现有状态与模板结构：

- `ui.treeViewPanelVisible`
- `SidebarPanels` 条件渲染；
- `manager-layout--tree-hidden` 可保留但不再需要改写 grid 列。

若保留该类，建议仅作为状态语义类，不承担核心布局回填职责。

### 5.2 Preview Panel 显隐

保持现有状态与模板结构：

- `ui.previewPanelVisible`
- `PreviewPanel` 条件渲染；
- `workspace-grid-shell--preview-hidden` 可保留但不再需要改写 grid 列。

若后续清理类名，可单独进行模板重命名或状态类移除；本次不强制改名，以减少非必要变更。

## 6. 取舍说明

### 6.1 保留类名、不立即重命名

虽然 `workspace-grid-shell` 名称在切换到 `flex` 后不再完全准确，但本次优先控制改动面：

- 先完成布局模型切换；
- 避免同时修改模板类名与样式类名；
- 降低回归范围；
- 后续若需要，可单独做命名清理。

### 6.2 不全站替换 grid

本次不是“禁用 grid”，而是将壳层主骨架从 `grid` 收敛为 `flex`。

保留组件内部 `grid` 的原因：

- 内容二维对齐仍然适合 `grid`；
- 一刀切替换会增加回归风险；
- 局部排版不影响当前 `Preview Panel` 空列问题；
- 保持现有视觉对齐更稳妥。

## 7. 验收标准

- `app-shell-frame`、`manager-layout`、`workspace-column`、`workspace-grid-shell` 的主布局语义改为 `flex`；
- `Preview Panel` 显示时，`Files Panel` 与 `Preview Panel` 横向排列且宽度稳定；
- `Preview Panel` 隐藏时，`Files Panel` 自动横向铺满，不再出现右侧空白列；
- `Tree View` 隐藏时，主工作区自动铺满，不依赖 grid 列回填；
- 中间断点下预览侧栏宽度缩窄且隐藏状态不留空；
- 小屏断点下 `Files Panel` 与 `Preview Panel` 能纵向堆叠，不出现横向溢出；
- `ActionBar`、文件表格、预览正文、`PathBar`、任务面板行为不回退；
- `cd web-ui && npm run typecheck` 与 `cd web-ui && npm run build` 通过；
- 完成默认 `code-review` 并将审查结论保存到 `docs_issue/`。
