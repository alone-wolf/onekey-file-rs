# T91: Web Files Panel Tree View 切换按钮任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-14
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`

## 目标

为 `web-ui` 的 `Files Panel` 顶部 `ActionBar` 左侧新增一个 `Tree View` 的 `show/hide` 切换按钮。

## 前置依赖

- `docs_plan/029-web_files_panel_tree_view_toggle_plan.md`
- `docs_design/030-web_files_panel_tree_view_toggle_design.md`
- `docs_design/027-web_files_panel_home_navigation_design.md`

## 交付物

- `ActionBar` 左侧新增 `Tree View` 切换按钮；
- 按钮文案根据显隐状态在 `Show Tree View` / `Hide Tree View` 间切换；
- 点击按钮可复用 `ui.toggleTreeViewPanel()` 控制左侧树整栏显隐；
- `TreeViewPanel` 移除自身标题区折叠/展开逻辑；
- 左侧树隐藏时主工作区布局自动扩展；
- 前端类型检查与构建通过。

## 建议改动文件

- `web-ui/src/views/FileManagerView.vue`
- `web-ui/src/components/shell/SidebarPanels.vue`
- `web-ui/src/components/actionbar/ActionBar.vue`
- `web-ui/src/components/tree-view/TreeViewPanel.vue`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/styles/layout.css`
- `web-ui/src/styles/components.css`

## 实施步骤

1. 把 `ui store` 中 Tree View 状态收敛为可见性语义；
2. 在布局层按可见性决定是否渲染 `SidebarPanels`；
3. 移除 `TreeViewPanel` 标题区的内部折叠逻辑；
4. 保持 `ActionBar` 按钮与 tooltip/`aria-*` 状态同步；
5. 运行 `cd web-ui && npm run typecheck` 与 `cd web-ui && npm run build`。

## 联调要点

- 左侧树显示时点击按钮应隐藏整栏；
- 左侧树隐藏时点击按钮应显示整栏；
- 主工作区在隐藏左栏后应占满桌面宽度；
- 左侧树标题区点击不再触发折叠；
- 其他动作组顺序与行为不受影响。

## 回归检查项

- `Show Hidden` 仍位于左侧动作区；
- `Preview Panel` 仍位于右侧固定区；
- 上传、下载、预览、删除等按钮禁用态不回退；
- 小屏下动作栏横向滚动行为不回退。

## 验收标准

- `ActionBar` 左侧出现 `Tree View` 显隐切换按钮；
- tooltip 与 `aria-label` 文案正确；
- 左侧树整栏显隐与布局同步正常；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
