# T17: 基础预览与界面收口

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test --workspace`

## 目标

在基础文件管理能力成型后，补上文本与图片预览，并统一空状态、错误提示和细节交互，让页面达到可持续使用的程度。

## 依赖

- `013-web_navigation_and_context.md`
- `014-web_file_table_and_selection.md`
- `016-web_task_panel_and_event_flow.md`

## 范围

- 文本文件预览。
- 图片预览。
- 预览入口与双击行为。
- 空状态优化。
- 错误提示优化。
- 基础视觉收口。

## 建议改动

- `web/static/app.js`
- `web/static/style.css`

建议抽象：

- `PreviewPanel`
- `TextPreview`
- `ImagePreview`
- `EmptyState`
- `ErrorToast`

## 关键要求

- 文本预览至少支持：
  - `txt`
  - `md`
  - `json`
- 图片预览至少支持常见图片格式。
- 预览应尽量不打断当前目录上下文。
- 空目录、无 agent、请求失败等状态都应有单独展示。

## 交付物

- 文本预览能力。
- 图片预览能力。
- 更完整的空状态与错误提示。
- 基础样式收口。

## 验收标准

- 用户能在不离开文件管理界面的前提下查看基础文件内容。
- 页面在空数据和失败情况下仍然可理解、可恢复。
- 整体交互明显从“演示页”升级为“基础工作台”。

## 非目标

- 不在本任务中实现 PDF、视频或 Office 预览。
