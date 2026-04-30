# T04: Agent 运行时与长连接闭环

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

实现 agent 的基础运行时，包括配置读取、主动连接 server、注册、心跳和断线重连。

## 依赖

- `001-workspace_bootstrap.md`
- `002-common_protocol_models.md`
- `003-server_agent_gateway.md`

## 范围

- agent 配置结构。
- WebSocket 客户端连接。
- 注册消息发送。
- 心跳循环。
- 断线重连。
- 基础运行日志。

## 建议改动

- `agent/config`
- `agent/connection`
- `agent/state`
- `agent/main.rs`

建议配置项至少包含：

- `server_url`
- `agent_id`
- `display_name`
- `root_dirs`
- `heartbeat_interval_secs`
- `reconnect_backoff_secs`

## 交付物

- 可启动的 agent 进程。
- agent 成功接入 server 的最小闭环。
- 断线重连日志与状态更新。

## 验收标准

- agent 启动后自动连接 server。
- server 可看到 `register` 与 `heartbeat`。
- server 重启后 agent 能自动重连。

## 非目标

- 不在本任务中执行文件系统任务。
