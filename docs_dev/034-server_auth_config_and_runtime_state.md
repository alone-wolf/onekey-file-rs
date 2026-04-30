# T34: Server 认证配置与运行时认证状态骨架

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已在 `crates/server/src/config.rs` 中加入 `AuthConfig`、`WebAuthConfig`、`ONEKEY_AGENT_TOKENS_MAP` 解析与配置错误校验。
- 已在 `crates/server/src/state.rs` 中加入运行时 JWT 密钥、内存活动会话表和 agent token 允许列表。
- 已补齐空 `agent_id`、空 token、重复 `agent_id`、缺少 `:` 等配置格式测试。

## 验证

- `cargo test --workspace`

## 目标

为轻量认证方案建立 server 侧基础骨架，包括认证相关 env 配置、启动时动态 JWT 密钥、内存活动登录态，以及 `ONEKEY_AGENT_TOKENS_MAP` 的解析与校验。

## 依赖

- `007-single_user_agent_auth.md`

## 范围

- 在 `ServerConfig` 中加入 Web 用户认证与 agent token map 相关配置。
- 在 `AppState` 或独立认证状态模块中加入：
  - 运行时 JWT 签名密钥
  - 内存活动登录态表
  - agent 允许列表
- 实现 `ONEKEY_AGENT_TOKENS_MAP` 解析。
- 对格式错误配置提供明确启动失败信息。

## 建议改动

- `crates/server/src/config.rs`
- `crates/server/src/state.rs`
- `crates/server/src/app.rs`
- `crates/server/src/lib.rs`

建议新增概念：

- `AuthConfig`
- `RuntimeAuthState`
- `ActiveJwtSession`
- `AgentTokenMap`

## 关键要求

- JWT 签名密钥必须在 server 启动时动态生成，不能从 env 读取。
- `ONEKEY_AGENT_TOKENS_MAP` 必须支持 `agent-a:token-a;agent-b:token-b` 格式。
- 空 token、空 agent_id、重复 agent_id、缺少 `:` 都必须视为配置错误。
- 当前阶段不引入数据库。

## 交付物

- 可解析的认证配置结构。
- 运行时认证状态骨架。
- `ONEKEY_AGENT_TOKENS_MAP` 解析函数与错误处理。

## 验收标准

- server 可以读取并校验轻量认证相关 env。
- 每次启动都会生成新的 JWT 密钥。
- 非法 `ONEKEY_AGENT_TOKENS_MAP` 会导致明确可见的启动错误。

## 非目标

- 不在本任务中实现登录 API。
- 不在本任务中实现任何前端改动。
