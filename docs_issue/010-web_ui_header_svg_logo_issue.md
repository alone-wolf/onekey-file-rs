# Web UI 左上角 SVG Logo 需求记录

## 基本信息

- 记录时间：2026-04-15 14:35 +0800
- 记录来源：用户新增需求
- 涉及范围：`web-ui/src/components/shell/AppShell.vue`、`web-ui/src/styles/components.css`、`web-ui/src/assets/`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：需要为 `onekey-files` 设计一个适合显示在 `web-ui` 左上角的 SVG logo，并接入现有头部品牌区域。

## 用户反馈

- 用户原话：`你帮我画一个 onekey-files 显示在 web-ui 左上角的 svg logo`

## 需求描述

- 当前 `web-ui` 顶部左上角仅显示纯文本 `Onekey Files`，缺少品牌图形识别元素。
- 头部区域宽度有限，logo 需要在较小尺寸下仍保持清晰可辨。
- 新 logo 应与现有蓝色系界面风格保持一致，避免引入突兀的配色和复杂细节。

## 处理方向

- 设计一个可直接用于前端的独立 SVG 资源；
- 图形语义同时体现 `OneKey` 与 `Files`，优先考虑钥匙、文件、容器等组合意象；
- 在 `AppShell` 左上角品牌区域接入该 logo，并保留现有文字品牌；
- 通过样式约束保证在桌面端头部中与现有间距、字号和控件布局兼容。

## 验收口径

- `web-ui` 左上角显示新的 SVG logo；
- logo 在约 `24px` 到 `32px` 的显示尺寸下仍有清晰轮廓；
- logo 配色与当前 `--accent` 蓝色体系协调；
- 头部现有按钮区、会话信息区布局不发生错位；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
