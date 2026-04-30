# Web Shell Header User 下拉菜单静态审查记录

## 基本信息

- 审查时间：2026-04-15 15:18 +0800
- 审查范围：`docs_issue/014-web_shell_user_dropdown_menu_issue.md`、`docs_plan/039-web_shell_user_dropdown_menu_plan.md`、`docs_design/040-web_shell_user_dropdown_menu_design.md`、`docs_dev/101-web_shell_user_dropdown_menu_task_pack.md`、`web-ui/src/components/shell/HeaderUserMenu.vue`、`web-ui/src/components/shell/AppShell.vue`、`web-ui/src/styles/components.css`
- 审查类型：代码与文档级别静态审查
- 审查结论：未发现需要新增整改的问题。

## 审查维度

- 结构正确性：检查用户名、`Settings` 与 `Log Out` 是否已从 header 平铺区收纳到 `User` 按钮 dropdown 中。
- 职责边界：检查用户菜单逻辑是否集中在独立 `HeaderUserMenu` 组件，而不是膨胀进 `AppShell` 或全局 `ui store`。
- 交互稳定性：检查菜单是否支持点击外部关闭、`Escape` 关闭、菜单项点击后关闭。
- 回归风险：检查 `Tasks` 按钮、open mode 下的设置入口与现有设置弹窗/退出流程是否保持可用。
- 文档一致性：检查 issue / plan / design / dev 文档与实现和验证结果是否一致。

## 审查证据

- 组件拆分检查：`HeaderUserMenu.vue` 已独立承载 `User` trigger、dropdown、定位与关闭逻辑，符合局部状态收敛目标。
- Header 接入检查：`AppShell.vue` 已移除已登录态下平铺的用户名、`Settings`、`Log Out`，改为保留 `Tasks` 并挂载 `HeaderUserMenu`。
- Fallback 检查：`authEnabled === false` 时仍保留 `Open mode` 文案与 `Settings` 入口，没有强制显示伪用户菜单。
- 交互检查：用户菜单复用了 `@floating-ui/vue` 的 `bottom-end` fixed 定位，并实现点击外部关闭和 `Escape` 关闭。
- 自动化验证：`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 均通过。

## 后续事项

- 当前无需新增整改 issue。
- 若后续想更贴近群晖风格，可再单独评估为 `User` trigger 增加头像占位或更明确的账户图标，但不影响本次结构收敛目标。
