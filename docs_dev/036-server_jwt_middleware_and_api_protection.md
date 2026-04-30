# T36: Server JWT 中间件与 HTTP API 保护

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已新增统一 JWT 中间件并接入文件管理、任务查询、agent 列表等受保护 HTTP API。
- 已统一 `401` 错误路径，覆盖未登录、无效 token、过期 token、登出后旧 token 等情况。
- 在未配置 Web Auth 时，中间件会保持兼容透传。

## 验证

- `cargo test --workspace`

## 目标

把现有受保护 HTTP API 全部接入统一 JWT 中间件，结束“拿到地址即可直接调用业务接口”的状态。

## 依赖

- `035-server_basic_login_and_jwt_issue.md`
- `007-single_user_agent_auth.md`

## 范围

- 新增统一 JWT 鉴权中间件。
- 保护现有文件管理与任务相关 API。
- 统一未授权错误格式。
- 保留公开静态资源与登录接口。

## 建议改动

- `crates/server/src/auth_middleware.rs`
- `crates/server/src/app.rs`
- `crates/server/src/handlers.rs`

建议保护范围：

- `/api/agents`
- `/api/tasks`
- `/api/tasks/{task_id}`
- `/api/agents/{agent_id}/files`
- `/api/agents/{agent_id}/file/*`

保持公开：

- `/`
- `/app.js`
- `/style.css`
- `/healthz`
- `/api/auth/login`

## 关键要求

- JWT 校验必须同时检查：
  - 验签
  - `exp`
  - `jti` 是否存在于内存活动登录态
- 不允许在每个 handler 中单独复制鉴权逻辑。
- 错误码应稳定，例如 `unauthorized` / `invalid_token` / `token_expired`。

## 交付物

- 可复用 JWT 中间件。
- 已接入保护的业务 API 路由。
- 统一未授权响应格式。

## 验收标准

- 未携带 JWT 的请求访问受保护 API 返回 `401`。
- 无效或过期 JWT 返回 `401`。
- 合法 JWT 可以正常访问现有业务 API。

## 非目标

- 不在本任务中实现浏览器事件 WebSocket 鉴权。
- 不在本任务中实现 agent 鉴权。
