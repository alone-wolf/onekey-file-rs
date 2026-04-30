# T43: Agent 文件操作与传输日志补齐

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已为 `agent` 启动、连接、注册、重连、心跳补齐标准化日志。
- 已为文件浏览、元数据、mkdir、rename、move、delete 增加 `started/completed/failed` 日志。
- 已为 upload/download/hash/zip/unzip 增加任务日志，并为传输进度增加节流输出。

## 验证

- `cargo check --workspace`
- `cargo test -p onekey-files-agent`

## 目标

让 `agent` 在执行核心文件操作和传输任务时，终端中始终能看到明确的开始、成功、失败状态。

## 依赖

- `042-logging_schema_and_runtime_format.md`
- `011-logging_standardization.md`

## 范围

- 为以下操作补齐生命周期日志：
  - `file.list`
  - `file.stat`
  - `file.mkdir`
  - `file.rename`
  - `file.move`
  - `file.delete`
  - `file.hash`
  - `file.zip`
  - `file.unzip`
- 为以下传输补齐日志：
  - `upload.started/completed/failed`
  - `download.started/completed/failed`
  - `transfer.progress`
- 为 agent 启动和连接补齐摘要日志：
  - `agent.startup`
  - `agent.connect.started`
  - `agent.connect.connected`
  - `agent.register.started`
  - `agent.register.accepted`
  - `agent.register.rejected`
  - `agent.reconnect.scheduled`

## 建议改动

- `crates/agent/src/runtime.rs`
- `crates/agent/src/fs_ops.rs`
- `crates/agent/src/archive.rs`
- `crates/agent/src/main.rs`

## 关键要求

- 每个核心操作至少覆盖：
  - `started`
  - `completed`
  - `failed`
- 失败日志必须带可读错误信息和稳定字段。
- 进度日志必须节流，不能每个 chunk 都刷一条。
- 不打印完整 token、认证头、文件内容。

## 交付物

- Agent 侧文件操作标准化日志。
- Agent 侧传输生命周期日志。
- Agent 启动和连接生命周期日志。

## 验收标准

- 使用 `RUST_LOG=info` 启动 agent 时，执行任意核心文件操作都能看到开始和结果日志。
- 上传下载过程中能看到节流后的进度日志和最终统计。
- 授权失败、路径非法、文件不存在等错误有明确终端输出。

## 非目标

- 不在本任务中补齐 server 侧日志。
- 不在本任务中引入 UI 侧日志展示。
