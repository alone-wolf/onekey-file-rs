# T38: Agent Token Map 解析与 Agent WebSocket 授权

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已扩展 agent 注册载荷，支持发送静态 `Bearer` token。
- 已在 server 侧用 `agent_id -> token` 做严格匹配校验，拒绝缺失 token、错误 token、未配置 agent。
- 已在 agent 侧增加 `ONEKEY_AGENT_TOKEN` 配置与注册失败反馈。

## 验证

- `cargo test --workspace`

## 目标

把 agent 接入从匿名注册升级为基于静态 token 的授权注册，server 通过 `ONEKEY_AGENT_TOKENS_MAP` 校验 `agent_id -> token` 映射后才允许 agent 上线。

## 依赖

- `034-server_auth_config_and_runtime_state.md`
- `007-single_user_agent_auth.md`

## 范围

- 扩展 agent 注册消息或握手载荷，加入 token。
- 在 `/ws/agent` 注册流程中校验 `agent_id` 与 token。
- 拒绝未配置、token 不匹配或缺失 token 的 agent。
- 保持现有 agent 上下线与任务流主链不被破坏。

## 建议改动

- `crates/common/src/task.rs`
- `crates/common/src/protocol.rs`
- `crates/server/src/state.rs`
- `crates/server/src/handlers.rs`
- `crates/agent/src/config.rs`
- `crates/agent/src/runtime.rs`

## 关键要求

- 校验依据必须是 `agent_id -> token` 一一对应，而不是“任意 token 存在即可”。
- token 错误的 agent 不能进入在线列表。
- agent 日志必须能明确体现授权失败。
- 日志中不能打印完整 token。

## 交付物

- 新版 agent 注册认证字段。
- server 侧 agent 授权校验。
- agent 侧 token 配置与发送逻辑。

## 验收标准

- 合法 `agent_id + token` 可以成功注册。
- 非法 token 无法注册。
- 未配置的 `agent_id` 无法注册。
- 授权失败的 agent 不会出现在 `/api/agents` 结果中。

## 非目标

- 不在本任务中实现 agent 配对和动态轮换。
- 不在本任务中实现复杂 agent 管理后台。
