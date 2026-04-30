# T03: Server 侧 Agent 接入网关

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

用 Axum 建立 server 最小控制面，支持 agent WebSocket 接入、连接登记、在线状态维护和基础日志。

## 依赖

- `001-workspace_bootstrap.md`
- `002-common_protocol_models.md`

## 范围

- 引入 Axum 应用骨架。
- 提供 agent WebSocket 接入口。
- 维护在线 agent 注册表。
- 处理注册消息与心跳消息。
- 暴露获取在线 agent 列表的最小 HTTP API。

## 建议改动

- `server/config`
- `server/state`
- `server/ws_agent`
- `server/registry`
- `server/http`

建议优先落地的接口：

- `GET /api/agents`
- `GET /healthz`
- `GET /ws/agent`

## 交付物

- 可启动的 server 进程。
- 可记录 agent 上下线的日志。
- 可查询在线 agent 列表的接口。

## 验收标准

- agent 连接后可在注册表中出现。
- 心跳超时后 agent 状态会变为离线。
- 日志中可看到 `agent_id`、连接事件和最后心跳时间。

## 非目标

- 不在本任务中转发具体文件操作请求。
- 不在本任务中实现 client 事件订阅。
