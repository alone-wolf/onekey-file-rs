# T40: Web 事件通道认证与页面刷新恢复

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已实现页面刷新后从 `sessionStorage` 恢复 JWT，并调用 `/api/auth/me` 做会话恢复。
- 已实现事件 WebSocket 连接后发送首帧 JWT 认证消息。
- 已实现 JWT 失效时清理本地状态、断开事件通道并回退到登录页。

## 验证

- `node --check web/static/app.js`
- `cargo test --workspace`

## 目标

让 Web 在页面刷新后基于本地 JWT 恢复登录态，并在事件 WebSocket 建立后主动发送首帧 JWT 认证消息。

## 依赖

- `037-server_events_ws_jwt_auth.md`
- `039-web_login_jwt_storage_and_request_injection.md`
- `007-single_user_agent_auth.md`

## 范围

- 页面启动时从 `sessionStorage` 读取 JWT。
- 调用 `/api/auth/me` 进行登录态恢复。
- 事件 WebSocket 连接成功后发送 JWT 认证首帧。
- 当 JWT 失效时，自动回退到登录页。

## 建议改动

- `web/static/app.js`
- `web/static/index.html`
- `web/static/style.css`

## 关键要求

- 本地有 JWT 但 `me` 校验失败时，必须清理本地状态。
- 事件通道未认证成功前，不应假设实时事件可用。
- JWT 失效时必须关闭现有事件 WebSocket 并返回登录页。
- 不能把 JWT 放入 WebSocket URL query。

## 交付物

- 页面刷新恢复逻辑。
- 事件 WebSocket 首帧认证接入。
- 会话失效回退逻辑。

## 验收标准

- 刷新页面后，合法 JWT 可恢复主应用。
- 失效 JWT 刷新后会回到登录页。
- 事件 WebSocket 会发送首帧 JWT 认证消息。

## 非目标

- 不在本任务中实现跨标签页登录态同步。
- 不在本任务中实现“记住我”之类持久登录。
