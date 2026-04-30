# T41: 轻量认证方案回归验证与文档补齐

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已补齐 server 认证回归测试，覆盖 Basic 登录、JWT API 保护、事件 WS 鉴权、agent token 授权和 server 重启后 JWT 失效。
- 已更新 `README.md`，补充 Web 登录、JWT、agent token、`ONEKEY_AGENT_TOKENS_MAP` 格式与运行示例。
- 已记录 `server` 重启导致旧 JWT 全部失效这一行为。

## 验证

- `cargo test --workspace`
- `node --check web/static/app.js`

## 目标

为轻量认证方案补齐关键自动化验证与使用文档，确保 `Basic Auth -> JWT`、事件通道鉴权和 agent 静态 token 授权都能稳定回归。

## 依赖

- `035-server_basic_login_and_jwt_issue.md`
- `036-server_jwt_middleware_and_api_protection.md`
- `037-server_events_ws_jwt_auth.md`
- `038-server_agent_token_map_and_ws_auth.md`
- `039-web_login_jwt_storage_and_request_injection.md`
- `040-web_events_auth_and_session_recovery.md`
- `007-single_user_agent_auth.md`

## 范围

- 增加 server 侧登录与鉴权测试。
- 增加 agent token 授权测试。
- 增加 server 重启后 JWT 失效验证。
- README 或运行文档补齐 env 配置和认证流程说明。

## 建议改动

- `crates/server/tests/*`
- `crates/common/tests/*` 按需补模型测试
- `README.md`
- `docs_design/007-single_user_agent_auth.md` 按需回填实现差异

建议覆盖场景：

- 正确 Basic Auth 登录
- 错误 Basic Auth 登录
- 无 JWT 访问受保护 API
- 无效 JWT / 过期 JWT
- 事件 WebSocket 无认证首帧
- 合法 agent token 注册
- 非法 agent token 注册
- server 重启前后的 JWT 失效差异

## 关键要求

- 必须覆盖成功路径和失败路径。
- 文档要明确 `ONEKEY_AGENT_TOKENS_MAP` 格式。
- 文档要明确“server 重启 = JWT 全部失效”。
- 日志和错误输出不能泄漏完整 JWT 或完整 agent token。

## 交付物

- 轻量认证方案测试集。
- 配置与运行文档补齐。
- 回归验证记录。

## 验收标准

- 轻量认证关键路径具备自动化测试或明确替代验证步骤。
- 文档可指导完成最小配置与登录接入。
- server 重启导致旧 JWT 失效这一行为被验证并记录。

## 非目标

- 不在本任务中实现完整安全评估体系。
- 不在本任务中实现密码 hash 演进方案。
