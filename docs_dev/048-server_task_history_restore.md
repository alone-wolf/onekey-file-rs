# T48: Server 启动时恢复任务历史

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test -p onekey-files-server --lib`

## 目标

让 server 在启动时从 JSONL 文件回放任务快照，恢复内存中的任务状态表。

## 依赖

- `047-server_task_history_config_and_store.md`

## 范围

- JSONL 按行读取
- `TaskHistoryRecord` 反序列化
- 恢复 `HashMap<String, TaskSummary>`
- `AppState` 初始化接入

## 建议改动

- `crates/server/src/task_history.rs`
- `crates/server/src/state.rs`
- `crates/server/src/app.rs`

建议落地内容：

- 增加 `load_task_history` 或同类函数
- 读取 JSONL 并按 `task_id` 保留最后快照
- `AppState::new` 或等效初始化路径接入恢复结果

## 关键要求

- 同一 `task_id` 多条记录时，必须以最后一条为准。
- 文件不存在时应视为正常空历史，而不是启动失败。
- 单行损坏应尽量跳过并记录日志，不能因为单条坏记录阻断全部恢复。

## 交付物

- 启动恢复逻辑。
- 恢复后的内存任务表初始化流程。

## 验收标准

- 配置了 JSONL 文件后，server 重启能恢复历史任务。
- `GET /api/tasks` 与 `GET /api/tasks/:task_id` 可读取恢复后的历史记录。
- 损坏行不会导致整个恢复流程失败。

## 非目标

- 不在本任务中实现运行时追加写入。
