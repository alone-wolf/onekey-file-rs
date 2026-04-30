# T30: Agent Hash 异步任务执行

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test -p onekey-files-agent --lib`

## 目标

把 agent 侧 `hash` 从同步请求处理改为后台任务执行，并在任务完成时上报结构化结果。

## 依赖

- `005-file_browse_and_stat.md`
- `009-zip_unzip_tasks.md`
- `029-common_task_result_payload.md`

## 范围

- `file.hash.request/response`
- `task.status`
- `task.error`
- `agent` 侧 hash 计算实现

## 建议改动

- `crates/agent/src/runtime.rs`
- `crates/agent/src/fs_ops.rs`

建议落地内容：

- 新增 `handle_hash`
- 请求受理后立即返回 accepted
- 使用 `tokio::spawn` + `spawn_blocking` 执行实际 hash
- 发送 `running` / `completed` / `failed`
- `completed` 时在 `result` 中携带 `HashResponse`

## 关键要求

- 大文件 hash 计算不能继续阻塞请求处理主链路。
- hash 完成结果必须包含：
  - `path`
  - `algorithm`
  - `digest`
  - `size`
- 非文件路径、非法算法等校验失败要走明确错误路径。
- 实现风格尽量和现有 `zip` / `unzip` 保持一致。

## 交付物

- Agent 侧异步 hash 任务处理链路。
- 可复用的 hash 计算实现。
- 任务状态与错误上报闭环。

## 验收标准

- `file.hash.request` 能立即返回 accepted。
- 后台任务最终能上报 `completed + result`。
- 大文件 hash 计算期间，agent 仍可继续处理其他请求。
- 非法请求能返回失败事件而不是静默中断。

## 非目标

- 不在本任务中实现 hash 百分比进度。
- 不在本任务中实现取消任务。
