# T99: Web UI 左上角 SVG Logo 任务包

## 状态

- [x] 已完成
- 开始时间: 2026-04-15
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`
  - `cd web-ui && npm run test`

## 目标

为 `onekey-files` 设计一个适合显示在 `web-ui` 左上角的 SVG logo，并将其接入 `AppShell` 头部品牌区域。

## 前置依赖

- `docs_issue/010-web_ui_header_svg_logo_issue.md`
- `docs_plan/037-web_ui_header_svg_logo_plan.md`
- `docs_design/038-web_ui_header_svg_logo_design.md`
- `web-ui/src/components/shell/AppShell.vue`

## 交付物

- 一个独立 SVG 资源文件；
- `AppShell` 左上角品牌区域的接入代码；
- 头部品牌区域的样式更新；
- 前端类型检查与构建验证结果；
- 静态审查记录。

## 建议改动文件

- `web-ui/src/assets/onekey-files-logo.svg`
- `web-ui/src/components/shell/AppShell.vue`
- `web-ui/src/styles/components.css`

## 实施步骤

1. 产出表达“钥匙 + 文件”语义的 SVG 图形；
2. 在 `AppShell` 品牌区域引入该 SVG；
3. 补充头部 logo 显示尺寸、间距和防压缩样式；
4. 运行 `cd web-ui && npm run typecheck`；
5. 运行 `cd web-ui && npm run build`；
6. 完成静态审查并写入 `docs_issue/`。

## 联调要点

- 检查 logo 与 `Onekey Files` 文本的垂直对齐；
- 检查窄一些的窗口下右侧会话区是否仍保持稳定；
- 检查 logo 在默认浅色背景上的清晰度；
- 检查打包后静态资源引用是否正常。

## 验收标准

- `AppShell` 左上角显示 SVG logo；
- logo 与现有 wordmark 组合自然，不显拥挤；
- 头部现有布局不回退；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过；
- `cd web-ui && npm run test` 通过。
