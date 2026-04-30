# T96: Web Files Panel 底部说明文案清理任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`

## 目标

保留 `web-ui` 中 `Files Panel` 左下角状态指示器，仅移除 `Double-click to open` 这类说明性后缀文案。

## 前置依赖

- `docs_plan/034-web_files_panel_status_hint_cleanup_plan.md`
- `docs_design/035-web_files_panel_status_hint_cleanup_design.md`

## 交付物

- `FilesPanel` 恢复底部状态摘要；
- `selectionSummary` 调整为仅清理说明性后缀；
- `files-panel-status` 样式恢复；
- 完成最小类型检查与构建验证；
- 产出对应静态审查 `issue` 文档。

## 建议改动文件

- `web-ui/src/components/files/FilesPanel.vue`
- `web-ui/src/styles/components.css`

## 实施步骤

1. 恢复 `FilesPanel` 底部状态区模板；
2. 调整 `selectionSummary`，在 `Home View` 只保留数量信息；
3. 恢复 `files-panel-status` 样式；
4. 运行 `cd web-ui && npm run typecheck`；
5. 运行 `cd web-ui && npm run build`；
6. 执行一次静态审查并记录到 `docs_issue/`。

## 联调要点

- 普通目录视图下底部继续显示 `items / selected` 摘要；
- `Home View` 下底部只显示数量，不再显示 `Double-click to open`；
- 搜索模式顶部摘要仍正常显示；
- 文件列表点击、框选、多选、预览不受影响。

## 回归检查项

- `ActionBar` 顶部按钮布局未变化；
- `FilesTable` 空态文案未变化；
- `ContextMenu`、`PreviewPanel`、搜索结果头部行为未回退；
- 面板底部状态栏位置与留白恢复正常。

## 验收标准

- `Files Panel` 左下角状态指示器已恢复；
- `Home View` 不再显示 `Double-click to open`；
- 目录/搜索视图仍保留数量与选择状态；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
