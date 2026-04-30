# T37: 事件 WebSocket 首帧 JWT 鉴权

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已为 `/api/ws/events` 增加首帧 JWT 认证流程。
- 已实现未认证超时断开、非法 token 断开、合法 token 后开始事件订阅。
- 已通过集成测试验证超时拒绝、非法 token 拒绝、合法 token 收到事件。

## 验证

- `cargo test --workspace`

## 目标

为浏览器事件 WebSocket 增加首帧 JWT 认证机制，确保只有已登录用户才能建立事件订阅。

## 依赖

- `035-server_basic_login_and_jwt_issue.md`
- `036-server_jwt_middleware_and_api_protection.md`
- `007-single_user_agent_auth.md`

## 范围

- 调整 `/api/ws/events` 的连接处理。
- 建连后等待首帧认证消息。
- 通过 JWT 校验后才开始事件订阅。
- 认证失败或超时则断开连接。

## 建议改动

- `crates/server/src/handlers.rs`
- `crates/server/src/event.rs`
- `crates/common/src/*` 按需新增事件认证消息模型

建议消息格式：

```json
{
  "type": "auth",
  "token": "<jwt>"
}
```

## 关键要求

- 不通过 URL query 传 JWT。
- 未认证前不得开始推送业务事件。
- 应设置合理超时时间，避免连接长期挂在未认证状态。
- 失败时要有明确日志，但不能打印完整 JWT。

## 交付物

- 事件 WebSocket 的首帧认证流程。
- 认证超时与失败处理。

## 验收标准

- 未发送认证首帧的连接会被超时断开。
- 非法 JWT 首帧会被拒绝。
- 合法 JWT 首帧后可正常收到事件。

## 非目标

- 不在本任务中改动前端登录页。
- 不在本任务中处理 agent WebSocket。
