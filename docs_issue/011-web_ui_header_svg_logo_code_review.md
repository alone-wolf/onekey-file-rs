# Web UI 左上角 SVG Logo 静态审查记录

## 基本信息

- 审查时间：2026-04-15 14:36 +0800
- 审查范围：`docs_issue/010-web_ui_header_svg_logo_issue.md`、`docs_plan/037-web_ui_header_svg_logo_plan.md`、`docs_design/038-web_ui_header_svg_logo_design.md`、`docs_dev/099-web_ui_header_svg_logo_task_pack.md`、`web-ui/src/assets/onekey-files-logo.svg`、`web-ui/src/components/shell/AppShell.vue`、`web-ui/src/styles/components.css`
- 审查类型：代码与文档级别静态审查
- 审查结论：未发现需要新增整改的问题。

## 审查维度

- 功能正确性：检查 SVG 资源是否已接入 `AppShell` 左上角品牌区域。
- 视觉一致性：检查 logo 配色、尺寸和间距是否符合当前蓝白系头部风格。
- 可访问性：检查装饰性 logo 是否避免与相邻 wordmark 产生重复读屏信息。
- 构建兼容性：检查 Vite 是否能正常解析并打包 SVG 资源。
- 文档一致性：检查 `issue / plan / design / dev` 文档是否与实现和验证结果一致。

## 审查证据

- SVG 资源检查：`web-ui/src/assets/onekey-files-logo.svg` 使用固定 `64x64` viewBox，图形由文件夹、钥匙圆环与钥匙齿组成，语义符合“文件 + onekey”目标。
- 组件接入检查：`AppShell` 通过 Vite 资源导入方式引用 SVG，并在 `shell-header-leading` 中与 `OneKey Files` wordmark 水平排列。
- 样式检查：`.shell-logo` 固定 `28px` 显示尺寸并设置 `flex: 0 0 28px`，避免头部空间变化时被压缩变形。
- 可访问性检查：logo 图片设置 `alt=""` 与 `aria-hidden="true"`，由相邻 `OneKey Files` 文本承担可读品牌信息。
- 自动化验证：`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 均通过。

## 后续事项

- 当前无需新增整改 issue。
- 若后续需要让登录页、加载页、favicon 或发布物图标同步使用该 logo，可单独规划一轮品牌资源扩展任务。
