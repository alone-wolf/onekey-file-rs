# Web UI 高级搜索面板滚动化规划

## 1. 背景

当前 `web-ui` 已具备高级搜索弹窗，但在视口高度不足时，对话框主体无法完整展示，导致底部筛选项和操作按钮被遮挡。用户希望保留现有字段与交互，仅优化布局，使面板内容能够上下滚动。

## 2. 目标

- 让高级搜索弹窗在小高度窗口下仍可完整访问全部内容；
- 保持 `AdvancedSearchDialog` 现有业务逻辑和字段结构不变；
- 让主要滚动发生在表单主体，而不是让整个弹窗脱离视口；
- 维持当前关闭方式、提交按钮位置和桌面端视觉风格。

## 3. 范围

### 3.1 本次纳入

- 记录本次用户反馈到 `docs_issue/`；
- 为高级搜索弹窗增加视口高度约束与内容滚动能力；
- 视需要补充窄屏下的网格布局收敛；
- 补齐 `plan / design / dev / code-review` 文档闭环。

### 3.2 本次不纳入

- 不调整高级搜索字段集合与提交流程；
- 不改动搜索结果模式、搜索 API 或 store 状态；
- 不引入新的弹窗组件抽象或全局滚动容器；
- 不修改设置弹窗等其他对话框的视觉方案，除非为本次修复所必需。

## 4. 实施顺序

1. 在 `docs_plan/`、`docs_design/`、`docs_dev/` 沉淀本次修复范围、方案和验证口径；
2. 检查 `AdvancedSearchDialog` 与现有对话框样式，确认最小改动点；
3. 在 `components.css` 中为高级搜索卡片补充最大高度、纵向布局和内容区滚动；
4. 视需要补充小屏断点下的网格收敛规则；
5. 执行类型检查、构建和单测；
6. 完成默认一次静态 `code-review`，将结论写入 `docs_issue/`。

## 5. 依赖关系

- 依赖 `docs_issue/020-web_ui_advanced_search_panel_scroll_issue.md` 记录用户诉求；
- 依赖 `docs_design/015-web_ui_advanced_search_design.md` 中“高级搜索使用弹窗承载复杂条件”的既有决策；
- 依赖 `web-ui/src/components/dialogs/AdvancedSearchDialog.vue` 的固定结构；
- 依赖 `web-ui/src/styles/components.css` 中既有 `dialog-*`、`settings-dialog-*` 与 `search-dialog-grid` 样式。

## 6. 风险与关注点

- 若只给卡片加滚动而不限制内容区，可能导致 header / footer 一起滚动，主操作仍不稳定；
- 若高度约束设置过紧，可能导致桌面大屏下也出现不必要的滚动；
- 若响应式收敛处理不完整，小屏下双列表单可能出现字段压缩过窄的问题；
- 需要保证遮罩点击关闭、`Escape` 关闭和按钮交互不受样式调整影响。

## 7. 验收口径

- 高级搜索弹窗在较矮视口中不再出现内容被裁切无法访问的问题；
- 主体区域可纵向滚动，底部操作区始终留在弹窗内；
- 小屏下输入控件宽度、对齐和间距保持可读；
- `cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将结论保存到 `docs_issue/`。
