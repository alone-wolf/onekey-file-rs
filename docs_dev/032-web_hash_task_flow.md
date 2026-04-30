# T32: Web Hash 任务流与结果展示

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test --workspace`

## 目标

把前端 `Hash` 操作接入统一任务流，不再同步等待 digest，而是通过任务面板和任务结果展示 hash 结果。

## 依赖

- `015-web_toolbar_and_dialogs.md`
- `016-web_task_panel_and_event_flow.md`
- `031-server_hash_task_api_and_state.md`

## 范围

- Hash 弹窗提交逻辑
- 任务面板中的 hash 任务展示
- Hash 结果弹窗
- 任务结果读取与前端状态缓存

## 建议改动

- `web/static/app.js`
- `web/static/style.css`

建议落地内容：

- `openHashDialog` 改为启动任务而不是直接取 digest
- 发起任务后刷新任务列表或依赖 ws 事件更新
- 任务完成后可从 `task.result` 中打开现有 hash 结果弹窗
- 为 `file.hash.request` 补齐任务类型文案和交互

## 关键要求

- 大文件 hash 期间，用户能在任务面板看到明确状态。
- 结果展示继续复用当前 digest 对话框，避免新造一套 UI。
- 前端要区分：
  - 任务已受理
  - 任务运行中
  - 任务已完成
  - 任务失败
- 页面刷新后，重新获取任务列表时能够恢复已知 hash 任务结果。

## 交付物

- 接入异步任务的 hash 操作入口。
- 任务面板中的 hash 任务展示。
- 可查看 digest 的结果展示流程。

## 验收标准

- 点击 `Hash` 后不会同步卡住对话框。
- 任务面板能显示 hash 任务状态。
- 完成后用户能看到正确的算法、文件大小和 digest。
- 失败时有明确错误反馈。

## 非目标

- 不在本任务中实现自动弹窗去重或复杂会话恢复策略。
