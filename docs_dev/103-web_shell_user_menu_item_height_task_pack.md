# T103: Web Shell User 菜单项高度优化任务包

## 状态

- [x] 已完成
- 创建时间: 2026-04-15
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`
  - `cd web-ui && npm run test`

## 目标

提升 `HeaderUserMenu` dropdown 中 `Settings` 与 `Log Out` 菜单项的视觉高度和点击面积，让操作项更符合桌面管理台风格。

## 前置依赖

- `docs_issue/018-web_shell_user_menu_item_height_issue.md`
- `docs_plan/041-web_shell_user_menu_item_height_plan.md`
- `docs_design/042-web_shell_user_menu_item_height_design.md`
- `web-ui/src/components/shell/HeaderUserMenu.vue`
- `web-ui/src/styles/components.css`

## 交付物

- 更高的菜单项基线高度；
- 更宽松的菜单项 padding 与图标尺寸；
- 类型检查、构建、单测与静态审查记录。

## 建议改动文件

- `web-ui/src/styles/components.css`

## 实施步骤

1. 提高 `user-menu-item` 的最小高度；
2. 调整菜单项 padding、字号、字重；
3. 调整菜单项图标尺寸；
4. 运行 `cd web-ui && npm run typecheck`；
5. 运行 `cd web-ui && npm run build`；
6. 运行 `cd web-ui && npm run test`；
7. 完成默认 `code-review` 并将结论写入 `docs_issue/`。

## 联调要点

- 检查 `Settings` 和 `Log Out` 的按钮高度是否更饱满；
- 检查图标和文本是否仍然垂直居中；
- 检查 danger / disabled / hover 态是否不回退；
- 检查菜单宽度没有被样式调整意外撑大。

## 验收标准

- `Settings` 与 `Log Out` 高度明显提升；
- 按钮点击面积更舒适；
- 菜单其余结构与交互不回退；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过；
- `cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将问题沉淀到 `docs_issue/`。
