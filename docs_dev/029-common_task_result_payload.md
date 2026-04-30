# T29: 通用任务结果载荷与 Hash 请求模型

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test -p onekey-files-common`

## 目标

为异步任务补齐通用 `result` 载荷能力，并让 `hash` 请求具备任务化所需的 `task_id`，为后续 agent/server/web 改造提供统一协议基础。

## 依赖

- `002-common_protocol_models.md`
- `009-zip_unzip_tasks.md`
- `016-web_task_panel_and_event_flow.md`

## 范围

- `HashRequest`
- `TaskStatusPayload`
- `TaskSummary`
- 与任务模型相关的序列化兼容

## 建议改动

- `crates/common/src/task.rs`
- `crates/common/src/model.rs`
- `crates/common/tests/protocol.rs`

建议落地内容：

- 给 `HashRequest` 增加 `task_id`
- 给 `TaskStatusPayload` 增加 `result: Option<serde_json::Value>`
- 给 `TaskSummary` 增加 `result: Option<serde_json::Value>`
- 补充最小 round-trip 测试

## 关键要求

- `result` 必须是通用字段，不能只为 hash 写死专用结构。
- 新字段加入后，原有无 `result` 的任务仍可正常反序列化。
- `HashResponse` 继续保留，后续作为 hash 任务完成结果的结构化载荷复用。

## 交付物

- 一组可承载任务结果的公共模型。
- 支持任务化的 `HashRequest`。
- 对应的模型序列化测试。

## 验收标准

- `task.status` 在有无 `result` 两种情况下都能正确序列化与反序列化。
- `HashRequest` 可以携带 `task_id`。
- 现有任务模型使用方完成编译适配。

## 非目标

- 不在本任务中改造 agent 或 server 的 hash 执行链路。
- 不在本任务中改造前端交互。
