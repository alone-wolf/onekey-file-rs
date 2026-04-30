# T31: Server Hash 任务 API 与状态存储

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test -p onekey-files-server --lib`

## 目标

把 server 侧 `/file/hash` 改造成异步任务启动接口，并让任务状态存储能够持久承载 hash 结果。

## 依赖

- `003-server_agent_gateway.md`
- `009-zip_unzip_tasks.md`
- `029-common_task_result_payload.md`
- `030-agent_hash_async_task.md`

## 范围

- `POST /api/agents/:agent_id/file/hash`
- `seed_task`
- `task.status` 存储与广播
- `GET /api/tasks`
- `GET /api/tasks/:task_id`

## 建议改动

- `crates/server/src/handlers.rs`
- `crates/server/src/state.rs`
- `crates/server/src/app.rs`
- `crates/server/src/event.rs`

建议落地内容：

- `hash` 接口改为返回 `AcceptedTaskResponse`
- server 侧在请求入口生成或透传 `task_id`
- 调用前先 `seed_task`
- 收到 `task.status` 时把 `result` 落入 `TaskSummary`
- 保证任务列表与任务详情都能返回 hash 结果

## 关键要求

- `/file/hash` 的行为应与 `zip` / `unzip` 任务接口保持一致。
- `task.error` 场景下，任务状态要能正确落成失败态。
- `result` 需要在 `list_tasks` / `get_task` 返回结构中可见。
- HTTP 启动请求只负责受理，不等待最终 digest。

## 交付物

- Server 侧 hash 任务启动接口。
- 能存储结构化任务结果的任务状态模型。
- 可供前端查询的 hash 任务结果接口输出。

## 验收标准

- 调用 `/file/hash` 返回 `task_id + accepted`。
- 轮询 `/api/tasks/:task_id` 能看到运行态和完成态。
- 完成态任务能读到 `result.digest`。
- 失败态任务能看到清晰错误信息。

## 非目标

- 不在本任务中处理前端展示逻辑。
