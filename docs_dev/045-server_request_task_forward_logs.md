# T45: Server 请求转发与任务流转日志补齐

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已为关键文件 API 增加 `api.request started/completed/failed` 日志。
- 已为 server -> agent 请求转发、流式 envelope 转发、下载流打开/关闭补齐日志。
- 已为 `task.seeded`、`task.status.updated`、`task.failed` 增加结构化日志。

## 验证

- `cargo test -p onekey-files-server`

## 目标

让 `server` 在处理 HTTP 请求、向 agent 转发请求、接收响应、写入任务状态时具备统一可跟踪的日志链路。

## 依赖

- `042-logging_schema_and_runtime_format.md`
- `044-server_auth_connection_logs.md`
- `011-logging_standardization.md`

## 范围

- 为关键业务 API 增加请求日志：
  - `api.request.started`
  - `api.request.completed`
  - `api.request.failed`
- 为 server -> agent 转发增加日志：
  - `agent.request.forwarded`
  - `agent.response.received`
- 为任务流转增加日志：
  - `task.seeded`
  - `task.status.updated`
  - `task.failed`
- 为下载/上传流增加日志：
  - `transfer.stream.opened`
  - `transfer.stream.progress`
  - `transfer.stream.closed`

## 建议改动

- `crates/server/src/handlers.rs`
- `crates/server/src/state.rs`
- `crates/server/src/event.rs` 按需补充

## 关键要求

- 日志应具备串联能力，优先通过：
  - `task_id`
  - `request_id`
  - `transfer_id`
  - `agent_id`
- 业务 API 日志优先覆盖关键操作，不要求实现完整 access log。
- 高频传输日志必须节流。
- 失败日志应包含稳定 `error_code`。

## 交付物

- Server 请求处理日志。
- Agent 转发/回包日志。
- 任务状态和传输流日志。

## 验收标准

- 触发任意文件任务后，server 终端可以串联看到：
  - 请求进入
  - 转发给 agent
  - 任务状态变化
  - 完成或失败
- 下载/上传流程能看到建立、进度、结束日志。

## 非目标

- 不在本任务中新增日志查询页面。
- 不在本任务中实现全量 HTTP access log。
