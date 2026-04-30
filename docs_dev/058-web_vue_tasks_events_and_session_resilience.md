# T58: Web Vue 任务面板、事件流与会话韧性迁移

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run typecheck`
  - `npm run build`

## 目标

完成新前端的任务列表初始化、任务排序、WebSocket 事件更新、agent 在线状态同步，以及 JWT 失效后的会话恢复与断线处理。

## 依赖

- `057-web_vue_file_actions_preview_and_context_menu.md`
- `016-web_task_panel_and_event_flow.md`
- `040-web_events_auth_and_session_recovery.md`

## 范围

- 初始化主动拉取任务列表
- 任务排序迁移
- 任务面板折叠/展开
- WebSocket 连接与认证
- 实时任务事件同步
- agent 在线状态同步
- 401 / WS 断线 / token 失效处理

## 建议改动

- `web-ui/src/stores/tasks.ts`
- `web-ui/src/ws/client.ts`
- `web-ui/src/composables/useTaskEvents.ts`
- `web-ui/src/components/tasks/TasksPanel.vue`
- `web-ui/src/components/tasks/TaskList.vue`
- `web-ui/src/components/tasks/TaskRow.vue`

## 关键要求

- 页面初始化后要主动拉取任务列表，不能只依赖 WS 增量。
- 任务排序要延续当前版本的合理排序策略。
- WS 事件消费必须通过 store，不要让视图组件直接处理原始消息。
- 登录态失效时，任务和事件状态要能正确清理，避免残留脏状态。

## 交付物

- 新前端下完整可用的任务面板与事件同步闭环。
- 会话失效和重连场景下的稳定恢复逻辑。

## 验收标准

- 页面初始化后能看到已有任务。
- 新任务和任务状态变化可以实时反映。
- agent 上下线状态可随事件更新。
- JWT 失效或登出后，WS 和任务状态能正确清理。

## 非目标

- 不在本任务中切换默认发布版本。
