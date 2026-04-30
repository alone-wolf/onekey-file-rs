# T89: Web PathBar Copy/Edit 按钮可见性任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-14
- 验证方式:
  - `cd web-ui && npm run typecheck`

## 目标

调整 `web-ui` 的 `PathBar` 右侧按钮：

- 删除独立 `Edit` 按钮；
- `Copy` 按钮仅在编辑模式下显示；
- 保持路径栏编辑、提交、取消、复制和高级搜索行为可用。

## 前置依赖

- `docs_plan/027-web_pathbar_copy_edit_visibility_plan.md`
- `docs_design/028-web_pathbar_copy_edit_visibility_design.md`
- `docs_design/006-web_path_bar_interaction.md`
- `docs_dev/056-web_vue_navigation_pathbar_and_history.md`

## 交付物

- `PathBar` 按钮可见性调整；
- `PathBar` 焦点区域处理编辑态退出；
- 编辑态 `Copy` 点击不会被失焦退出逻辑破坏；
- 前端类型检查通过。

## 建议改动文件

- `web-ui/src/components/pathbar/PathBar.vue`
- `web-ui/src/components/pathbar/PathInput.vue`

## 实施步骤

1. 在 `PathBar` 路径编辑区域上增加本地 ref，用于判断焦点是否仍停留在路径编辑区域内；
2. 调整焦点离开处理，接收 `FocusEvent` 并在焦点仍位于路径编辑区域内时跳过退出；
3. 为 `Copy` 的 `TooltipAnchor` 增加编辑态渲染条件；
4. 删除 `Edit` 的 `TooltipAnchor` 与按钮；
5. 为路径编辑区域增加不改变 flex 布局的样式；
6. 运行 `cd web-ui && npm run typecheck`。

## 联调要点

- 展示态点击面包屑轨道仍能进入编辑态；
- 展示态右侧仅保留高级搜索等非本次删除按钮；
- 编辑态右侧显示 `Copy`；
- 点击编辑态 `Copy` 时仍能触发复制；
- 点击路径栏外部时仍会退出编辑态。

## 回归检查项

- `Advanced Search` 禁用条件不变；
- 目录过滤输入不受影响；
- 路径提交与取消逻辑不变；
- 面包屑段导航按钮仍阻止冒泡，不误进入编辑态。

## 验收标准

- `Copy` 只在 `navigation.mode === 'edit'` 时渲染；
- `Edit` 按钮不再出现在 `PathBar` 中；
- `cd web-ui && npm run typecheck` 通过。
