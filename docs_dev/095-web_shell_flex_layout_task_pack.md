# T95: Web Shell Flex 布局改造任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-15 09:52 +0800
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`

## 目标

将 `web-ui` 壳层级布局从多层 `grid` 主导收敛为 `flex` 主导，统一 header / sidebar / workspace / preview 的伸缩模型，并修复中间断点下隐藏 `Preview Panel` 后 `Files Panel` 未铺满的问题。

## 前置依赖

- `docs_plan/033-web_shell_flex_layout_plan.md`
- `docs_design/034-web_shell_flex_layout_design.md`
- `docs_design/030-web_files_panel_tree_view_toggle_design.md`
- `docs_dev/091-web_files_panel_tree_view_toggle_task_pack.md`

## 交付物

- `layout.css` 中壳层主骨架切换为 `flex`：
  - `app-shell-frame`
  - `manager-layout`
  - `workspace-column`
  - `workspace-grid-shell`
- `components.css` 中与壳层耦合的面板伸缩约束完成同步；
- `Preview Panel` 隐藏时 `Files Panel` 自动铺满；
- `Tree View` 隐藏时主工作区自动铺满；
- 中间断点与小屏断点行为保持稳定；
- 类型检查与构建通过；
- 完成一次默认 `code-review` 并沉淀 `docs_issue/`。

## 建议改动文件

- `web-ui/src/styles/layout.css`
- `web-ui/src/styles/components.css`
- 如确有必要再调整：
  - `web-ui/src/components/files/FilesPanel.vue`
  - `web-ui/src/components/shell/MainWorkspace.vue`
  - `web-ui/src/components/shell/SidebarPanels.vue`

## 实施步骤

1. 将 `app-shell-frame` 从纵向 `grid` 改为纵向 `flex`；
2. 将 `manager-layout` 从左右 `grid` 改为横向 `flex`，并兼容 `Tree View` 隐藏态；
3. 将 `workspace-column` 从上下 `grid` 改为纵向 `flex`；
4. 将 `workspace-grid-shell` 从 `grid` 改为 `flex`，使 `files-panel` 弹性填充、`preview-panel` 固定宽度；
5. 收敛中间断点与小屏断点样式，确保显隐状态不再通过列定义覆盖实现；
6. 运行 `cd web-ui && npm run typecheck` 与 `cd web-ui && npm run build`；
7. 完成默认静态 `code-review`，将问题写入 `docs_issue/`。

## 联调要点

- `Preview Panel` 显示时应保持右侧固定宽度；
- `Preview Panel` 隐藏时主文件区应立刻铺满；
- `Tree View` 显示/隐藏时左栏与主工作区宽度分配正常；
- `PathBar` 与文件区在纵向 `flex` 下不出现高度塌陷；
- 文件列表、预览正文、树视图在容器高度内仍能正确滚动。

## 回归检查项

- `ActionBar` 现有按钮顺序、禁用态、滚动行为不回退；
- `PathBar` 在桌面和小屏下交互不回退；
- `Preview Panel` 图片/文本预览显示不回退；
- 左侧树的小屏高度与滚动行为不回退；
- 任务面板、Toast、Tooltip、ContextMenu 不受壳层布局切换影响。

## 验收标准

- `app-shell-frame`、`manager-layout`、`workspace-column`、`workspace-grid-shell` 按设计切为 `flex`；
- 中间断点下隐藏 `Preview Panel` 后不再出现空白列；
- `Tree View` 与 `Preview Panel` 显隐行为均正确；
- 小屏下无额外横向滚动或异常留白；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过；
- 默认 `code-review` 已完成，问题已记录到 `docs_issue/`。
