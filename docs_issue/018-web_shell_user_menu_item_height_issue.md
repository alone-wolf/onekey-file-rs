# Web Shell User 菜单项高度偏小问题记录

## 基本信息

- 记录时间：2026-04-15 15:29 +0800
- 记录来源：用户追加意见
- 涉及范围：`web-ui/src/components/shell/HeaderUserMenu.vue`、`web-ui/src/styles/components.css`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：当前用户菜单中的 `Settings` 与 `Log Out` 按钮高度偏小，需要提升点击面积和视觉密度。

## 用户反馈

- 用户原话：`现在这个弹窗的 Settings 和 LogOut 按钮的高度偏小了`

## 问题描述

- 当前用户菜单项 `user-menu-item` 的垂直内边距较小；
- 图标和文本行高偏紧，导致按钮看起来偏扁；
- 在桌面管理台风格的下拉菜单里，操作项应具备更明显的点击面积和更稳定的视觉节奏。

## 修正方向

- 提升菜单项的最小高度；
- 增加垂直内边距和文本字号/字重；
- 适度放大菜单图标尺寸；
- 保持菜单结构、颜色与交互逻辑不变。

## 验收口径

- `Settings` 与 `Log Out` 菜单项高度明显高于当前版本；
- 图标、文本与垂直居中关系自然；
- hover / disabled / danger 状态不回退；
- 后续实现阶段完成后，`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过。
