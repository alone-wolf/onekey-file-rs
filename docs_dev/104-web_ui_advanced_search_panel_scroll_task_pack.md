# T104: Web UI 高级搜索面板滚动化任务包

## 状态

- [x] 已完成
- 创建时间：2026-04-16
- 完成时间：2026-04-16
- 对应问题：`docs_issue/020-web_ui_advanced_search_panel_scroll_issue.md`
- 对应规划：`docs_plan/042-web_ui_advanced_search_panel_scroll_plan.md`
- 对应设计：`docs_design/043-web_ui_advanced_search_panel_scroll_design.md`
- 验证方式：
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`
  - `cd web-ui && npm run test`

## 目标

修复高级搜索弹窗在视口高度不足时内容无法完整显示的问题，让面板主体支持上下滚动，同时保持头部说明与底部操作区稳定可达。

## 前置依赖

- `docs_issue/020-web_ui_advanced_search_panel_scroll_issue.md`
- `docs_plan/042-web_ui_advanced_search_panel_scroll_plan.md`
- `docs_design/043-web_ui_advanced_search_panel_scroll_design.md`
- `docs_design/015-web_ui_advanced_search_design.md`
- `web-ui/src/components/dialogs/AdvancedSearchDialog.vue`
- `web-ui/src/styles/components.css`

## 交付物

- 高级搜索弹窗视口高度约束；
- 高级搜索表单主体滚动能力；
- 小屏场景下的布局收敛样式；
- 类型检查、构建、单测与静态审查记录。

## 建议改动文件

- `web-ui/src/styles/components.css`
- 如确有必要，可调整 `web-ui/src/components/dialogs/AdvancedSearchDialog.vue`

## 实施步骤

1. 复核高级搜索弹窗模板结构与现有对话框样式；
2. 为 `advanced-search-dialog-card` 增加最大高度与纵向 flex 布局；
3. 为高级搜索 `settings-dialog-body` 增加独立纵向滚动；
4. 在小屏断点下收敛 `search-dialog-grid` 布局；
5. 运行 `cd web-ui && npm run typecheck`；
6. 运行 `cd web-ui && npm run build`；
7. 运行 `cd web-ui && npm run test`；
8. 完成默认 `code-review` 并将结论写入 `docs_issue/`。

## 联调要点

- 检查较矮窗口下是否仍能访问 `Modified Before`、复选框和底部按钮；
- 检查滚动是否只发生在表单主体而不是整个卡片；
- 检查 `Cancel` / `Search` 是否保持在卡片内并可点击；
- 检查遮罩点击关闭与 `Escape` 关闭行为是否不回退；
- 检查小屏下双列表单是否自然收敛为单列。

## 验收标准

- 高级搜索弹窗内容不再被视口裁切；
- 面板主体支持上下滚动，底部操作区保持稳定可见；
- 小屏下字段宽度与间距可读；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过；
- `cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将问题沉淀到 `docs_issue/`。

## 完成说明

- `web-ui/src/styles/components.css` 已为 `advanced-search-dialog-card` 增加最大高度、纵向 flex 布局和内容区独立滚动。
- `web-ui/src/styles/components.css` 已在小屏断点下同步收敛 `dialog-backdrop` 内边距和 `search-dialog-grid` 的单列布局。
- `cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 已通过。
