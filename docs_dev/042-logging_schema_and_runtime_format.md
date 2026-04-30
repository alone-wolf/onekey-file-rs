# T42: 日志事件模型与运行时输出格式骨架

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已新增 `crates/common/src/logging.rs`，统一解析 `ONEKEY_LOG_FORMAT=text|json` 并初始化 `tracing`。
- 已将 `agent` 与 `server` 启动日志初始化收口到公共入口。
- 已为 `tracing-subscriber` 增加 `json` 输出能力预留。

## 验证

- `cargo check --workspace`

## 目标

为 `agent` 和 `server` 建立统一日志标准的基础骨架，包括事件命名、公共字段约定，以及运行时 text/json 输出格式切换入口。

## 依赖

- `011-logging_standardization.md`

## 范围

- 明确统一日志字段：
  - `component`
  - `event`
  - `outcome`
  - `agent_id`
  - `task_id`
  - `request_id`
  - `transfer_id`
  - `path`
  - `kind`
  - `duration_ms`
  - `error_code`
- 为 `agent` / `server` 的日志初始化增加统一配置入口。
- 预留 `ONEKEY_LOG_FORMAT=text|json`。
- 如有必要，增加轻量辅助函数或宏，减少散乱日志写法。

## 建议改动

- `crates/agent/src/main.rs`
- `crates/server/src/main.rs`
- `crates/common/src/*` 按需新增日志辅助定义
- `README.md` 或运行文档按需补充日志 env

## 关键要求

- 不引入第二套日志系统，继续基于 `tracing`。
- 默认仍保持人类可读的 text 输出。
- `json` 输出应作为可选模式预留，不要求本任务覆盖全部业务事件。
- 不能在初始化阶段泄漏敏感配置。

## 交付物

- 统一日志初始化入口。
- text/json 输出切换基础能力。
- 日志字段命名规范的代码级落点。

## 验收标准

- `agent` 和 `server` 都能在不改业务逻辑的情况下使用统一日志初始化。
- 设置 `ONEKEY_LOG_FORMAT=json` 时，至少能输出合法 JSON 日志。
- 默认 text 输出行为不回退。

## 非目标

- 不在本任务中补齐全部业务日志点。
- 不在本任务中实现外部日志平台接入。
