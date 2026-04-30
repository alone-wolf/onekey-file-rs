# T101: Web Shell Header User 下拉菜单任务包

## 状态

- [x] 已完成
- 创建时间: 2026-04-15
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`
  - `cd web-ui && npm run test`

## 目标

将 `web-ui` 顶部右侧当前平铺的用户名、`Settings` 与 `Log Out` 收纳到一个 `User` 按钮及其 dropdown menu 中，保留 `Tasks` 为独立入口，并让交互接近群晖式桌面管理台风格。

## 前置依赖

- `docs_issue/014-web_shell_user_dropdown_menu_issue.md`
- `docs_plan/039-web_shell_user_dropdown_menu_plan.md`
- `docs_design/040-web_shell_user_dropdown_menu_design.md`
- `web-ui/src/components/shell/AppShell.vue`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/composables/useAuth.ts`

## 交付物

- 独立 `HeaderUserMenu` 组件；
- `AppShell` 右侧会话区结构调整；
- 用户菜单的 dropdown 浮层定位与关闭逻辑；
- `Settings` / `Log Out` 菜单项接入；
- 类型检查、构建、单测与静态审查记录。

## 建议改动文件

- `web-ui/src/components/shell/AppShell.vue`
- `web-ui/src/components/shell/HeaderUserMenu.vue`
- `web-ui/src/components/actionbar/ActionIcon.vue`
- `web-ui/src/styles/components.css`
- `web-ui/src/stores/ui.ts`

## 实施步骤

1. 新增 `HeaderUserMenu.vue`，实现 `User` 按钮与 dropdown 骨架；
2. 使用 `@floating-ui/vue` 为用户菜单提供 `bottom-end` 定位；
3. 接入用户名展示、`Settings` 打开与 `Log Out` 行为；
4. 改造 `AppShell`，移除当前平铺的用户名 / `Settings` / `Log Out`；
5. 为点击外部关闭、`Escape` 关闭和 disabled 态补齐交互；
6. 补充菜单 trigger / dropdown 的样式；
7. 运行 `cd web-ui && npm run typecheck`；
8. 运行 `cd web-ui && npm run build`；
9. 运行 `cd web-ui && npm run test`；
10. 完成默认 `code-review` 并将结论写入 `docs_issue/`。

## 联调要点

- 检查 `User` 按钮在桌面、中等宽度、小屏下的位置与宽度；
- 检查菜单打开后是否正确贴靠 trigger 的右下侧；
- 检查点击外部、按 `Escape`、点击菜单项后的关闭行为；
- 检查 `Settings` 是否仍能拉起现有设置弹窗；
- 检查 `Log Out` 在 `loginPending` 时的禁用态与重复点击保护；
- 检查 tooltip 与 dropdown 同时存在时是否会互相遮挡。

## 验收标准

- header 右侧新增 `User` 按钮并替代当前平铺用户区；
- dropdown 内包含用户名、`Settings`、`Log Out`；
- `Settings` 与 `Log Out` 逻辑不回退；
- dropdown 的定位、关闭与基础键盘交互稳定；
- open mode 下仍保留清晰设置入口；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过；
- `cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将问题沉淀到 `docs_issue/`。
