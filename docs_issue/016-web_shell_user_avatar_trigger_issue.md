# Web Shell Header User 菜单头像 Trigger 需求记录

## 基本信息

- 记录时间：2026-04-15 15:28 +0800
- 记录来源：用户新增需求
- 涉及范围：`web-ui/src/components/shell/HeaderUserMenu.vue`、`web-ui/src/components/actionbar/ActionIcon.vue`、`web-ui/src/styles/components.css`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：需要将当前 header 右侧的 `User` 文字按钮改为更现代的头像（或头像 icon）风格 `IconButton`。

## 用户反馈

- 用户原话：`对的，可以将这个 文字按钮改成使用头像（或者说头像icon）的 IconButton，会更现代`

## 需求描述

- 当前已实现的 `HeaderUserMenu` 使用文字 `User` 作为 trigger；
- 用户希望进一步贴近更现代的管理台风格，将 trigger 改为头像型 icon button；
- 本次调整只涉及 trigger 视觉和交互承载方式，不改 dropdown 内容和底层逻辑。

## 处理方向

- 用头像/用户图标替换 `User` 文案；
- trigger 改为 icon button 风格，保留现有 dropdown 逻辑；
- 继续保证菜单的可访问性、键盘交互与 tooltip/aria label；
- 保持 `Settings` / `Log Out` 菜单行为不变。

## 验收口径

- header 右侧用户菜单 trigger 不再显示 `User` 文字；
- trigger 改为头像 icon 风格按钮；
- 点击后仍能打开当前用户菜单；
- 菜单中的用户名、`Settings`、`Log Out` 行为不回退；
- 后续实现阶段完成后，`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过。
