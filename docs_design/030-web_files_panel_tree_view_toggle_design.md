# Web Files Panel Tree View 切换按钮设计

## 1. 设计目标

本设计用于在 `Files Panel` 顶部 `ActionBar` 补充一个可近手访问的 `Tree View` 显隐开关，让用户在主文件区操作时可以快速收起或展开左侧树，而不必移动到侧栏标题区。

核心目标：

- 把按钮放到 `ActionBar` 左侧首个动作组；
- 让左侧 `Tree View` 采用类似 `Preview Panel` 的整栏 show/hide 模式；
- 保持现有动作栏分组和视觉节奏不被打散。

## 2. 交互设计

### 2.1 按钮位置

按钮位于 `ActionBar` 横向动作带最左侧，放在当前 `Show Hidden` 按钮之前。

排序调整为：

- `Tree View show/hide`
- `Show Hidden`
- 其余现有文件动作组
- 右侧固定区 `Preview Panel`

### 2.2 按钮行为

点击按钮时调用 `ui.toggleTreeViewPanel()`，切换左侧整栏是否渲染：

- `ui.treeViewPanelVisible.value === true`
  - 点击后隐藏整个左侧 `Tree View` 栏
- `ui.treeViewPanelVisible.value === false`
  - 点击后重新显示整个左侧 `Tree View` 栏

行为对齐 `Preview Panel`：

- 面板自身不再保留“只折叠 body、保留 header”的内部收缩模式；
- `SidebarPanels` 在隐藏态直接不渲染 `TreeViewPanel`；
- `manager-layout` 在隐藏态切为单列，让主工作区吃满宽度。

### 2.3 文案与可访问性

按钮 tooltip 与 `aria-label` 使用当前动作语义，而不是固定标题：

- 展开中：`Hide Tree View`
- 隐藏中：`Show Tree View`

同时增加 `aria-pressed` 表示当前是否处于“显示中”状态，便于辅助技术识别切换按钮。

## 3. 布局设计

### 3.1 左栏显隐

桌面宽度下，默认布局为：

- 左栏 `Tree View`
- 右侧主工作区

当 Tree View 隐藏时：

- `SidebarPanels` 不再渲染；
- `manager-layout` 从 `280px + 1fr` 切换为 `1fr`；
- `workspace-column` 回到第一列，避免留下空白侧栏。

### 3.2 TreeViewPanel 标题区

`TreeViewPanel` 标题区保留：

- 标题 `Tree View`
- 状态文案
- `Refresh` 按钮
- 右键菜单入口

移除：

- 点击标题触发折叠/展开的行为
- 与折叠态相关的 class / body `v-if`

## 4. 视觉设计

- 复用现有 `icon-button` 与 `TooltipAnchor`；
- 不新增独立样式 token；
- 维持动作栏分组边界，只在最左侧新增一个动作组；
- 图标继续复用当前左侧面板动作语义，不为本次需求扩展额外视觉系统。

## 5. 边界与取舍

- 新增 `setTreeViewPanelVisible()`，让布局层也可显式设置可见性；
- 不把按钮放到右侧固定区，避免与 `Preview Panel` 的右侧语义混淆；
- 不再保留标题区与动作栏两个折叠入口，避免双重交互语义。

## 6. 验收标准

- `ActionBar` 左侧新增 `Tree View` 切换按钮；
- 按钮 tooltip / `aria-label` 随显隐状态正确切换；
- 点击按钮后左侧 `Tree View` 整栏与主工作区布局同步变化；
- `TreeViewPanel` 标题区点击不再触发折叠；
- `npm run typecheck` 与 `npm run build` 通过。
