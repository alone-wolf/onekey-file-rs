# T97: Web Files Panel No Selection 文案精简任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`

## 目标

精简 `Files Panel` 底部状态栏空选中态文案，删除 `No selection`，保留数量和已选数量。

## 前置依赖

- `docs_issue/006-web_files_panel_no_selection_hint_cleanup_issue.md`
- `docs_plan/035-web_files_panel_no_selection_hint_cleanup_plan.md`
- `docs_design/036-web_files_panel_no_selection_hint_cleanup_design.md`

## 交付物

- 空选中态显示 `N items`；
- 选中态显示 `N items • M selected`；
- `Home View` 显示 `N items`；
- 完成前端类型检查与构建验证；
- 完成静态审查记录。

## 建议改动文件

- `web-ui/src/components/files/FilesPanel.vue`

## 实施步骤

1. 修改 `selectionSummary` 的空选中态分支；
2. 确认 `Home View` 与选中态文案不回退；
3. 运行 `cd web-ui && npm run typecheck`；
4. 运行 `cd web-ui && npm run build`；
5. 记录静态审查结论到 `docs_issue/`。

## 验收标准

- 没有选中文件时不显示 `No selection`；
- 有选中文件时仍显示选中数量；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
