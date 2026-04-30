# T55: Web Vue 只读浏览闭环迁移

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run typecheck`
  - `npm run build`

## 目标

先在新前端中完成“可登录后浏览”的最小闭环，包括 agent 列表、目录树、文件列表、当前目录过滤和基础只读浏览行为。

## 依赖

- `054-web_vue_layout_tokens_and_panel_shell.md`
- `013-web_navigation_and_context.md`
- `014-web_file_table_and_selection.md`

## 范围

- 加载 agent 列表
- 当前 agent 选择
- 目录树展示与展开
- 文件列表展示
- 文件列表排序与选择
- 当前目录本地过滤
- `show hidden` 展示切换

## 建议改动

- `web-ui/src/stores/agents.ts`
- `web-ui/src/stores/files.ts`
- `web-ui/src/components/agents/AgentsPanel.vue`
- `web-ui/src/components/agents/AgentList.vue`
- `web-ui/src/components/directory-tree/DirectoryTreePanel.vue`
- `web-ui/src/components/directory-tree/DirectoryTree.vue`
- `web-ui/src/components/files/FilesPanel.vue`
- `web-ui/src/components/files/FilesTable.vue`
- `web-ui/src/components/files/FilesTableRow.vue`
- `web-ui/src/components/files/DirectoryFilterInput.vue`

## 关键要求

- 现有“切换 agent 会影响当前浏览位置”的逻辑要按现版语义迁移，不得无意重置路径。
- 目录过滤继续只做当前目录本地过滤。
- `show hidden` 仍然属于显示偏好，不写入页面导航状态。
- 文件表格的列、排序、选择、图标和时间展示要尽量贴近现版。

## 交付物

- 新前端下可用的只读浏览页面。
- agent、目录、文件三层浏览数据闭环。

## 验收标准

- 登录后能加载 agent 列表。
- 能浏览目录并看到文件列表。
- 当前目录过滤可用。
- `show hidden` 可切换且不影响 URL/history。

## 非目标

- 不在本任务中完成上传、删除、重命名等写操作。
- 不在本任务中完成浏览器前进/后退绑定。
