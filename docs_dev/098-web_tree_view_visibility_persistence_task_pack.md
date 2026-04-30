# T98: Web Tree View 显示状态持久化任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run test`
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`

## 目标

让 `web-ui` 的 `Tree View` 左栏显隐状态持久化到 `localStorage`，页面刷新后保持用户最近一次的显示选择。

## 前置依赖

- `docs_issue/008-web_tree_view_visibility_persistence_issue.md`
- `docs_plan/036-web_tree_view_visibility_persistence_plan.md`
- `docs_design/037-web_tree_view_visibility_persistence_design.md`
- `docs_design/030-web_files_panel_tree_view_toggle_design.md`

## 交付物

- `preferences store` 支持 `treeViewPanelVisible` 持久化字段；
- `ui store` 从偏好初始化 `Tree View` 可见性并在切换时回写；
- 补充最小前端测试覆盖读写与刷新恢复；
- 完成前端测试、类型检查与构建验证；
- 完成静态审查记录。

## 建议改动文件

- `web-ui/src/stores/preferences.ts`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/stores/preferences.test.ts`

## 实施步骤

1. 扩展 `PersistedPreferences` 和默认值；
2. 增加 `setTreeViewPanelVisible()` 持久化接口；
3. 让 `ui store` 使用偏好初始化并统一回写；
4. 为偏好存储增加最小测试；
5. 运行 `cd web-ui && npm run test`；
6. 运行 `cd web-ui && npm run typecheck`；
7. 运行 `cd web-ui && npm run build`；
8. 记录静态审查结论到 `docs_issue/`。

## 联调要点

- 点击 `ActionBar` 的 `Tree View` 按钮后刷新页面，显隐状态应保持；
- `Preview Panel` 的原有持久化能力不能回退；
- 旧 `localStorage` 数据缺少新字段时不能报错。

## 验收标准

- `Tree View` 默认显示且可切换；
- 切换后的显隐状态刷新后可恢复；
- `cd web-ui && npm run test` 通过；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
