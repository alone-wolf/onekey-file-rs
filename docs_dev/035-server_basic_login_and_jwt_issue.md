# T35: Server Basic Auth 登录与 JWT 签发

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已实现 `POST /api/auth/login`、`GET /api/auth/me`、`POST /api/auth/logout`。
- 已实现 JWT claims 生成、`jti` 内存会话登记、登出后即时失效。
- 已兼容“未配置 Web Auth 时保持开放模式”的 `me/logout` 处理。

## 验证

- `cargo test --workspace`

## 目标

实现 Web 单用户登录最小闭环：使用 `Basic Auth` 调用登录接口，通过 env 中的用户名密码校验后，由 server 签发 JWT 并登记到内存活动登录态。

## 依赖

- `034-server_auth_config_and_runtime_state.md`
- `007-single_user_agent_auth.md`

## 范围

- 实现 `POST /api/auth/login`。
- 实现 `GET /api/auth/me`。
- 实现 `POST /api/auth/logout`。
- 生成 JWT claims。
- 在内存中登记与撤销 `jti` 对应的活动登录态。

## 建议改动

- `crates/server/src/auth.rs`
- `crates/server/src/handlers.rs`
- `crates/server/src/app.rs`
- `crates/common/src/*` 按需增加 auth 响应模型

建议 claims：

- `sub`
- `username`
- `iat`
- `exp`
- `jti`

## 关键要求

- 登录必须通过 `Authorization: Basic ...` 完成，不额外引入 JSON 用户名密码提交模型。
- `logout` 必须使当前 JWT 对应的 `jti` 从内存活动表中失效。
- `me` 必须用于前端判断当前 JWT 是否仍有效。
- 不得在日志中输出完整密码或完整 JWT。

## 交付物

- 登录、登出、当前用户查询接口。
- JWT 生成与校验基础逻辑。
- 内存活动登录态写入与删除。

## 验收标准

- 正确用户名密码可登录并返回 JWT。
- 错误 Basic Auth 返回 `401`。
- 有效 JWT 可通过 `me` 接口确认身份。
- 登出后原 JWT 立即失效。

## 非目标

- 不在本任务中保护现有业务 API。
- 不在本任务中实现 WebSocket 鉴权。
