# T49: Server 任务历史运行时追加写入

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test -p onekey-files-server --lib`

## 目标

在任务状态变化时，把最新任务快照顺序追加到 JSONL 历史文件中，形成可恢复的 append-only 任务历史。

## 依赖

- `047-server_task_history_config_and_store.md`
- `048-server_task_history_restore.md`

## 范围

- 单 writer 后台任务
- `seed_task`
- `store_task_status`
- `fail_task`

## 建议改动

- `crates/server/src/task_history.rs`
- `crates/server/src/state.rs`

建议落地内容：

- 建立 `mpsc::Sender<TaskSummary>` 到 writer task 的写入链路
- 统一 `persist_task_summary` 接口
- 在 `seed_task` / `store_task_status` / `fail_task` 中接入追加写入

## 关键要求

- 必须避免多处并发直接写文件。
- 持久化失败不能拖垮在线任务主流程。
- append 的内容必须是“最新任务快照”。

## 交付物

- JSONL 顺序写入链路。
- 与任务生命周期接通的持久化接入点。

## 验收标准

- 新任务 accepted 后会写入一条快照。
- running/completed/failed 更新后会追加新快照。
- dispatch 失败等早期失败场景也能留下失败记录。
- 持久化失败时 server 仍能继续提供在线能力。

## 非目标

- 不在本任务中实现 rotation 或 compaction。
