# T47: Server 任务历史配置与 JSONL Store 骨架

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test -p onekey-files-server --lib`

## 目标

为 server 引入任务历史持久化的配置入口，并建立独立的 JSONL 历史存储模块骨架，为后续恢复与运行时写入提供统一基础。

## 依赖

- `003-server_agent_gateway.md`
- `031-server_hash_task_api_and_state.md`

## 范围

- `ServerConfig`
- 任务历史配置解析
- `server/task_history` 模块骨架
- JSONL 记录结构

## 建议改动

- `crates/server/src/config.rs`
- `crates/server/src/lib.rs`
- 新增 `crates/server/src/task_history.rs`

建议落地内容：

- 在 `ServerConfig` 中增加 `task_history_path: Option<PathBuf>`
- 增加环境变量：
  - `ONEKEY_TASK_HISTORY_PATH`
- 定义 `TaskHistoryRecord`
- 定义 JSONL store/writer 的最小骨架

## 关键要求

- 未配置 `ONEKEY_TASK_HISTORY_PATH` 时，server 行为必须与当前保持一致。
- JSONL 记录必须以 `TaskSummary` 快照为核心，而不是事件增量。
- 模块职责要清晰，不能把文件读写逻辑散落在 `state.rs` 各处。

## 交付物

- 任务历史配置项。
- JSONL store 模块骨架。
- 可复用的任务历史记录结构。

## 验收标准

- `ServerConfig::from_env` 能解析任务历史路径。
- `task_history` 模块可以独立编译通过。
- 未开启历史持久化时，现有 server 行为不变。

## 非目标

- 不在本任务中实现历史恢复。
- 不在本任务中实现运行时写入。
