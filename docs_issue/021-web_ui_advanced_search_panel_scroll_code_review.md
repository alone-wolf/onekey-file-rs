# Web UI 高级搜索面板滚动化静态审查记录

## 基本信息

- 审查时间：2026-04-16 16:30 +0800
- 审查范围：`docs_issue/020-web_ui_advanced_search_panel_scroll_issue.md`、`docs_plan/042-web_ui_advanced_search_panel_scroll_plan.md`、`docs_design/043-web_ui_advanced_search_panel_scroll_design.md`、`docs_dev/104-web_ui_advanced_search_panel_scroll_task_pack.md`、`web-ui/src/styles/components.css`
- 审查类型：代码与文档级别静态审查
- 审查结论：未发现需要新增整改的问题。

## 审查维度

- 视口约束：检查高级搜索弹窗是否在小高度窗口内保持完整可见。
- 滚动归属：检查滚动是否限制在表单主体，而不是让整个卡片或遮罩失控滚动。
- 操作可达：检查 `Cancel` 与 `Search` 是否在滚动过程中持续留在弹窗内。
- 响应式收敛：检查小屏下双列字段是否收敛为单列，避免输入框被压缩过窄。
- 文档一致性：检查 issue / plan / design / dev 与当前实现、验证结果是否一致。

## 审查证据

- 布局检查：`advanced-search-dialog-card` 已增加 `max-height`、`display: flex`、`flex-direction: column` 和 `overflow: hidden`，可将弹窗稳定限制在视口内。
- 滚动检查：高级搜索的 `settings-dialog-body` 已增加 `flex: 1 1 auto`、`min-height: 0` 与 `overflow-y: auto`，表单主体可独立上下滚动。
- 小屏检查：`@media (max-width: 720px)` 下已同步收敛 `dialog-backdrop` 内边距，并将 `search-dialog-grid` 切换为单列，避免小屏溢出和字段挤压。
- 回归检查：未改动 `AdvancedSearchDialog.vue` 的模板逻辑，遮罩点击关闭、`Escape` 关闭和按钮提交流程保持原样。
- 自动化验证：`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 均通过。

## 后续事项

- 当前无需新增整改 issue。
- 若后续高级搜索继续扩展更多筛选条件，可再评估是否将“可滚动对话框”抽象为通用样式能力，统一复用到其他复杂弹窗。
