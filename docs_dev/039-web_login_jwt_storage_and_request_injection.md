# T39: Web 登录页、JWT 存储与请求注入

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已为 Web 增加登录页和 `sessionStorage` 中的 JWT 持有逻辑。
- 已将业务 API 请求统一收口到带 Bearer 注入的请求封装。
- 已增加登出入口，并在开放模式下隐藏无意义的登出操作。

## 验证

- `node --check web/static/app.js`
- `cargo test --workspace`

## 目标

为 Web 增加登录页和 JWT 持有逻辑，并让后续 HTTP API 请求统一自动附带 `Bearer JWT`。

## 依赖

- `035-server_basic_login_and_jwt_issue.md`
- `036-server_jwt_middleware_and_api_protection.md`
- `007-single_user_agent_auth.md`

## 范围

- 增加登录页 UI。
- 使用 `Basic Auth` 调用登录接口。
- 将 JWT 保存到 `sessionStorage`。
- 封装统一 API 请求注入 `Authorization: Bearer ...`。
- 增加登出入口。

## 建议改动

- `web/static/index.html`
- `web/static/app.js`
- `web/static/style.css`

建议新增前端状态：

- `auth.token`
- `auth.user`
- `auth.authenticated`
- `auth.loading`
- `auth.error`

## 关键要求

- `Basic Auth` 只用于登录接口，不得在后续业务请求中继续复用。
- JWT 建议保存在 `sessionStorage`，而不是 `localStorage`。
- 登出后必须清理 JWT 并回到登录页。
- 现有业务请求入口应统一走封装层注入 Bearer JWT。

## 交付物

- 登录页。
- JWT 持有与清理逻辑。
- 统一 API 请求鉴权注入。

## 验收标准

- 未登录时页面显示登录页。
- 登录成功后进入主应用。
- 业务 API 请求自动带上 `Bearer JWT`。
- 登出后本地 JWT 被清理。

## 非目标

- 不在本任务中实现事件 WebSocket 鉴权接入。
- 不在本任务中实现 agent 管理界面。
