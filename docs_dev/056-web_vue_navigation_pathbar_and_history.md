# T56: Web Vue 导航、PathBar 与历史行为迁移

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run typecheck`
  - `npm run build`

## 目标

将当前 Web 的导航模型迁移到新前端，包括 `agent + path` 历史状态、初始化恢复、`popstate` 恢复，以及统一路径栏的双态交互。

## 依赖

- `055-web_vue_read_only_browsing_flow.md`
- `018-web_navigation_history_state.md`
- `019-web_navigation_initial_restore.md`
- `020-web_navigation_popstate_restore.md`
- `021-web_navigation_entrypoint_unification.md`
- `022-web_path_bar_shell_unification.md`
- `023-web_path_bar_editing_flow.md`
- `024-web_path_bar_accessibility_and_responsive.md`
- `025-web_path_bar_regression_and_validation.md`

## 范围

- 导航状态模型
- URL 编解码
- 初始化恢复
- 浏览器前进/后退恢复
- PathBar 展示态与编辑态
- `Up` 与面包屑导航

## 建议改动

- `web-ui/src/stores/navigation.ts`
- `web-ui/src/composables/useNavigation.ts`
- `web-ui/src/components/pathbar/PathBar.vue`
- `web-ui/src/components/pathbar/Breadcrumbs.vue`
- `web-ui/src/components/pathbar/PathInput.vue`

建议至少实现：

- `readNavigationStateFromUrl`
- `buildNavigationUrl`
- `writeNavigationHistory`
- `restoreNavigationFromHistory`

## 关键要求

- 历史只记录 `agent + path`。
- `showHidden`、过滤词、面板状态等不得进入历史。
- 浏览器历史必须是全局线性栈，不为每个 agent 建独立浏览器栈。
- PathBar 的复制、编辑、提交、取消交互要与现版高度一致。

## 交付物

- 新前端下可工作的地址导航系统。
- 与浏览器前进/后退绑定的目录浏览闭环。

## 验收标准

- 页面刷新后可按 URL 恢复到目标 agent/path。
- 浏览器前进/后退可恢复到之前浏览位置。
- PathBar 可展示、编辑、提交和取消。
- `showHidden` 不会污染导航历史。

## 非目标

- 不在本任务中完成所有文件写操作。
