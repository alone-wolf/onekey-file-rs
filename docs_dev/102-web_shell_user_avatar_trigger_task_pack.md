# T102: Web Shell Header User 菜单头像 Trigger 任务包

## 状态

- [x] 已完成
- 创建时间: 2026-04-15
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`
  - `cd web-ui && npm run test`

## 目标

将 `HeaderUserMenu` 的 trigger 从 `User` 文字按钮调整为头像 icon button，同时保持用户菜单现有 dropdown 内容和交互行为不变。

## 前置依赖

- `docs_issue/016-web_shell_user_avatar_trigger_issue.md`
- `docs_plan/040-web_shell_user_avatar_trigger_plan.md`
- `docs_design/041-web_shell_user_avatar_trigger_design.md`
- `web-ui/src/components/shell/HeaderUserMenu.vue`
- `web-ui/src/components/actionbar/ActionIcon.vue`

## 交付物

- 用户头像图标映射；
- icon button 版用户菜单 trigger；
- 对应的样式更新；
- 类型检查、构建、单测与静态审查记录。

## 建议改动文件

- `web-ui/src/components/shell/HeaderUserMenu.vue`
- `web-ui/src/components/actionbar/ActionIcon.vue`
- `web-ui/src/styles/components.css`

## 实施步骤

1. 为 `ActionIcon` 增加用户头像图标；
2. 将 `HeaderUserMenu` trigger 改为头像 icon button；
3. 补齐纯图标 trigger 的 `aria-label` 和必要样式；
4. 调整 hover / focus / open 状态；
5. 运行 `cd web-ui && npm run typecheck`；
6. 运行 `cd web-ui && npm run build`；
7. 运行 `cd web-ui && npm run test`；
8. 完成默认 `code-review` 并将结论写入 `docs_issue/`。

## 联调要点

- 检查 trigger 是否仍清晰表达“账户入口”；
- 检查打开态背景和边框是否足够明显；
- 检查图标按钮在桌面和小屏下是否与 `Tasks` 按钮对齐；
- 检查 tooltip / aria-label 是否覆盖纯图标语义；
- 检查 dropdown 打开后位置与交互不回退。

## 验收标准

- `User` 文案 trigger 已改为头像 icon button；
- 用户菜单 dropdown 行为不回退；
- trigger 的 hover / focus / open 状态清晰；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过；
- `cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将问题沉淀到 `docs_issue/`。
