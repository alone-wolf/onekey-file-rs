# Web Shell Header User 下拉菜单需求记录

## 基本信息

- 记录时间：2026-04-15 15:12 +0800
- 记录来源：用户新增需求
- 涉及范围：`web-ui/src/components/shell/AppShell.vue`、`web-ui/src/components/dialogs/SettingsDialog.vue`、`web-ui/src/styles/components.css`、`web-ui/src/stores/ui.ts`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：需要将顶部 header 右侧已登录用户信息收纳到一个 `User` 按钮内，并通过下拉菜单承载用户名、`Settings` 与 `Log Out` 操作。

## 用户反馈

- 用户原话：`我们可以仿照群晖的web的设计，将已登陆的用户的信息收到一个用户按钮里，也就是说，有一个 User 按钮显示在 header右端，点击显示包含“用户名”、“Settings按钮”、“LogOut按钮” 的 DropDownMenu`

## 需求描述

- 当前 header 右侧直接展示了：
  - 登录状态文案；
  - 用户名；
  - `Settings` 按钮；
  - `Log Out` 按钮。
- 这种平铺方式在顶部信息密度提升后显得偏散，不利于收敛为更像桌面 NAS 控制台的右侧用户入口。
- 用户希望仿照群晖 Web 管理台风格，将已登录用户相关信息统一收纳到一个 `User` 按钮中，再通过 dropdown menu 展示具体信息和操作。

## 处理方向

- 保留 `Tasks` 按钮独立存在；
- 将用户会话相关入口改为一个位于 header 最右侧的 `User` 按钮；
- 点击后展开下拉菜单，至少包含：
  - 当前用户名；
  - `Settings` 按钮；
  - `Log Out` 按钮；
- 保证菜单具备点击外部关闭、键盘关闭和基础可访问性。

## 验收口径

- header 右端出现 `User` 按钮；
- 已登录状态下，用户名不再平铺显示在 header 中，而是收纳进 dropdown；
- 点击 `User` 按钮可展开包含用户名、`Settings`、`Log Out` 的菜单；
- `Settings` 仍能打开现有设置弹窗；
- `Log Out` 仍能触发现有退出流程；
- 后续实现阶段完成后，`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过。
