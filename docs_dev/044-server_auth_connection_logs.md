# T44: Server 鉴权与连接生命周期日志补齐

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已为 `server` 启动补充 Web 鉴权模式和 Agent 鉴权模式摘要日志。
- 已为 Web 登录、JWT 校验、agent 注册、心跳超时补齐标准化日志。
- 已为 `agent_ws` 和 `events_ws` 的连接、鉴权成功、鉴权拒绝、断开流程补齐日志。

## 验证

- `cargo test -p onekey-files-server`

## 目标

为 `server` 的启动、Web 鉴权、agent 接入、WebSocket 连接过程建立统一日志，确保连接和授权链路可观测。

## 依赖

- `042-logging_schema_and_runtime_format.md`
- `011-logging_standardization.md`

## 范围

- 启动与配置摘要日志：
  - `server.startup`
  - `server.auth.mode`
  - `server.agent_auth.mode`
- Web 鉴权日志：
  - `web.login.attempt`
  - `web.login.succeeded`
  - `web.login.failed`
  - `web.logout.succeeded`
  - `jwt.accepted`
  - `jwt.rejected`
  - `jwt.expired`
- Agent 接入与连接日志：
  - `agent.register.attempt`
  - `agent.register.accepted`
  - `agent.register.rejected`
  - `agent.heartbeat.received`
  - `agent.heartbeat.timeout`
  - `agent.disconnected`
- WebSocket 生命周期日志：
  - `events_ws.connected`
  - `events_ws.authenticated`
  - `events_ws.rejected`
  - `events_ws.disconnected`
  - `agent_ws.connected`
  - `agent_ws.disconnected`

## 建议改动

- `crates/server/src/main.rs`
- `crates/server/src/auth.rs`
- `crates/server/src/auth_middleware.rs`
- `crates/server/src/handlers.rs`
- `crates/server/src/state.rs`

## 关键要求

- 不打印密码、JWT 原文、agent token 原文。
- 鉴权失败日志应能区分：
  - 缺失认证头
  - 凭证错误
  - token 过期
  - token 无效
  - agent token 拒绝
- 启动摘要日志应能明确当前是否开启：
  - Web 鉴权
  - Agent 鉴权

## 交付物

- Server 启动和鉴权标准化日志。
- Agent 与事件 WebSocket 连接生命周期日志。

## 验收标准

- 登录成功/失败、agent 接入成功/失败、事件 WS 鉴权成功/失败时均有明确日志。
- 心跳超时和断线有稳定日志输出。
- 默认 `RUST_LOG=info` 下可直接观察到主要连接与授权状态。

## 非目标

- 不在本任务中补齐所有任务和转发链路日志。
