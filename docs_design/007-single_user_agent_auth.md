# 单用户与 Agent 授权验证设计

本文件基于 [005-single_user_agent_auth.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_plan/005-single_user_agent_auth.md) 的轻量方案，整理一套适合当前项目阶段的认证设计。

这一版设计明确放弃：

- 数据库存储用户与会话
- Cookie Session
- agent 配对码
- agent token 持久化管理平台
- 多用户、多租户、RBAC

转而采用更直接的方案：

- `web` 用用户名密码 `Basic Auth` 登录
- `server` 登录成功后签发 `JWT`
- 后续 Web API 与事件通道统一使用 `Bearer JWT`
- JWT 签名密钥在 `server` 启动时动态生成，只存在运行内存
- `server` 重启后，所有 JWT 与登录态立即失效
- `agent` 使用静态 `Bearer Token`
- `server` 通过 `ONEKEY_AGENT_TOKENS_MAP` 从 env 读取多 agent token 映射

## 1. 设计目标

本设计需要解决以下问题：

1. 浏览器如何通过最小成本完成登录
2. 登录后如何统一保护 HTTP API 与事件 WebSocket
3. agent 如何在不引入数据库与配对流程的前提下完成授权接入
4. 如何确保 `server` 重启后旧 JWT 自动失效

目标边界：

- 单用户
- 单管理员
- 不做 Cookie Session
- 不做会话落盘
- 不做 agent 配对和轮换系统
- 不做多角色与细粒度权限

## 2. 总体模型

系统中有两条独立认证链路：

### 2.1 Web 用户链路

- 主体：唯一管理员
- 登录方式：`Basic Auth`
- 后续访问方式：`Bearer JWT`
- 会话状态：仅存在 `server` 运行内存

### 2.2 Agent 链路

- 主体：具体 agent 实例
- 授权方式：静态 `Bearer Token`
- 配置来源：`env`
- 校验依据：`agent_id -> token` 的固定映射

这两条链路必须完全分离：

- Web 的 JWT 不能用于 agent 接入
- agent token 不能用于访问 Web API

## 3. Server 侧设计

## 3.1 认证配置

建议增加以下配置项：

```env
ONEKEY_WEB_USERNAME=admin
ONEKEY_WEB_PASSWORD=your-password
ONEKEY_JWT_EXPIRES_SECS=3600
ONEKEY_AGENT_TOKENS_MAP=agent-a:token-a;agent-b:token-b
```

其中：

- `ONEKEY_WEB_USERNAME`
  - 单用户管理员用户名
- `ONEKEY_WEB_PASSWORD`
  - 单用户管理员密码
- `ONEKEY_JWT_EXPIRES_SECS`
  - JWT 过期时间，建议默认 3600 秒
- `ONEKEY_AGENT_TOKENS_MAP`
  - 多 agent 的静态 token 映射

当前阶段允许用户名密码以明文 env 形式存在，但后续可演进为密码 hash。

## 3.2 JWT 密钥生命周期

JWT 签名密钥必须满足以下约束：

- `server` 每次启动时动态生成
- 只存在运行内存
- 不写 env
- 不写文件
- 不落数据库

这意味着：

- 旧 JWT 只能在当前 `server` 进程生命周期内有效
- `server` 重启后，旧 JWT 会因为验签失败而立即失效

这是当前方案的设计目标，不是限制条件外的副作用。

## 3.3 内存状态

建议 `server` 在运行内存中维护以下两类状态：

### 3.3.1 Web 活动登录态

建议结构：

- `jti -> session_info`

其中 `session_info` 至少包含：

- `username`
- `issued_at`
- `expires_at`
- `last_seen_at`

### 3.3.2 Agent 允许列表

来自 env 的固定映射：

- `agent_id -> token`

这不是运行时生成的会话，而是启动时加载的配置态。

## 3.4 模块建议

建议在 `server` 中新增或整理以下模块：

- `auth`
  - Web 登录、登出、JWT 生成与校验
- `auth_state`
  - 保存 JWT 密钥和活动登录态
- `agent_auth`
  - 解析 `ONEKEY_AGENT_TOKENS_MAP` 并校验 agent token
- `auth_middleware`
  - HTTP API 的 JWT 校验中间件
- `config`
  - 认证相关 env 解析

## 4. Web 登录设计

## 4.1 登录接口

建议新增：

- `POST /api/auth/login`

行为：

1. 浏览器发送：
   - `Authorization: Basic base64(username:password)`
2. `server` 校验用户名和密码
3. 校验成功后：
   - 生成 JWT
   - 生成 `jti`
   - 写入内存活动登录态
4. 返回：
   - JWT
   - 当前用户基础信息

建议响应格式：

```json
{
  "token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user": {
    "username": "admin"
  }
}
```

## 4.2 为什么登录后改用 JWT

不建议让浏览器在所有业务请求里都反复发送 `Basic Auth`。

原因：

- 用户名密码暴露频率更高
- WebSocket 场景不友好
- 业务层统一性更差

因此：

- `Basic Auth` 只用于换取 JWT
- 后续所有 API 统一带 `Bearer JWT`

## 4.3 当前用户接口

建议新增：

- `GET /api/auth/me`

作用：

- 页面刷新后确认本地 JWT 是否仍然有效
- 返回当前登录用户信息

## 4.4 登出接口

建议新增：

- `POST /api/auth/logout`

行为：

- 从内存活动登录态中删除当前 JWT 对应的 `jti`

只要删除成功，即便 JWT 本身尚未过期，也应立即失效。

## 5. JWT 设计

## 5.1 claims 建议

JWT 最小字段建议：

- `sub`
- `username`
- `iat`
- `exp`
- `jti`

示例：

```json
{
  "sub": "admin",
  "username": "admin",
  "iat": 1770000000,
  "exp": 1770003600,
  "jti": "uuid"
}
```

## 5.2 校验规则

JWT 校验建议同时满足：

- 验签通过
- `exp` 未过期
- `jti` 存在于当前 `server` 内存活动登录态中

只有同时满足，才视为有效登录态。

## 5.3 过期策略

建议先采用短期 JWT：

- 默认 1 小时

原因：

- 符合当前轻量方案
- 降低长时间泄漏风险
- 与“重启即失效”模型一致

## 6. HTTP API 保护设计

现有这些接口建议全部纳入 JWT 保护：

- `/api/agents`
- `/api/tasks`
- `/api/tasks/{task_id}`
- `/api/agents/{agent_id}/files`
- `/api/agents/{agent_id}/file/*`

无需 JWT 的公开接口：

- `/`
- `/app.js`
- `/style.css`
- `/healthz`
- `/api/auth/login`

建议通过统一 JWT 中间件保护，而不是在每个 handler 中手写校验。

## 7. WebSocket 事件通道设计

当前浏览器事件通道也必须受 JWT 保护。

浏览器原生 WebSocket 不适合稳定地附带 `Authorization` 头，因此建议采用：

- 建连后首帧发送认证消息

示例：

```json
{
  "type": "auth",
  "token": "<jwt>"
}
```

server 行为建议：

1. 连接建立后进入未认证状态
2. 在限定时间内等待认证消息
3. JWT 校验通过后，开始事件订阅
4. 校验失败或超时则断开连接

不建议：

- 把 JWT 放到 URL query 中

因为：

- 更容易进入日志
- 泄漏风险更高

## 8. Agent 授权设计

## 8.1 配置模型

`server` 侧通过单个 env 加载全部 agent token：

```env
ONEKEY_AGENT_TOKENS_MAP=agent-a:token-a;agent-b:token-b
```

`agent` 侧自身配置：

```env
ONEKEY_AGENT_ID=agent-a
ONEKEY_AGENT_TOKEN=token-a
ONEKEY_AGENT_SERVER_URL=ws://127.0.0.1:8080/ws/agent
```

## 8.2 `ONEKEY_AGENT_TOKENS_MAP` 解析规则

建议规则如下：

- 先按 `;` 拆分每个 agent 条目
- 每项再按第一个 `:` 拆成：
  - `agent_id`
  - `token`
- 空项忽略
- `agent_id` 为空视为配置错误
- `token` 为空视为配置错误
- 重复 `agent_id` 视为配置错误

示例：

```env
ONEKEY_AGENT_TOKENS_MAP=agent-a:token-a;agent-b:token-b;agent-c:token-c
```

## 8.3 授权语义

server 必须校验：

- 提交的 `agent_id` 是否存在于允许列表
- 对应 token 是否匹配

不建议只做：

- “任意 token 命中允许列表即可”

因为正确模型必须是：

- `agent_id -> token` 一一对应

## 8.4 Agent 注册方式

当前阶段建议沿用现有注册消息结构，但增加认证字段。

例如：

```json
{
  "agent_id": "agent-a",
  "display_name": "Office Mac",
  "hostname": "office-mac",
  "os": "macos",
  "arch": "aarch64",
  "version": "0.1.0",
  "capabilities": ["list_dir", "upload", "download"],
  "root_dirs": ["/Users/demo"],
  "auth": {
    "scheme": "bearer",
    "token": "token-a"
  }
}
```

可以继续使用第一条 `agent.register` 消息承载 token，不必额外引入配对协议。

## 8.5 失败处理

当 agent token 错误时：

- `server` 拒绝该 agent 注册
- 不将其加入在线 agent 列表
- agent 端日志输出明确的 `unauthorized` 类错误

## 9. Web 前端设计

## 9.1 登录页

前端至少需要补：

- 用户名输入框
- 密码输入框
- 登录按钮
- 登录错误提示

## 9.2 JWT 持有方式

当前阶段建议：

- 保存在 `sessionStorage`

原因：

- 标签页关闭后自然失效
- 与当前轻量方案更一致
- 不额外引入长期持久化

## 9.3 页面启动流程

建议：

1. 页面启动
2. 从 `sessionStorage` 读取 JWT
3. 如果没有 JWT
   - 显示登录页
4. 如果有 JWT
   - 调用 `/api/auth/me`
5. 如果 `me` 成功
   - 进入主应用
6. 如果 `me` 失败
   - 清理本地 JWT
   - 返回登录页

## 9.4 登出流程

建议：

1. 调用 `/api/auth/logout`
2. 清理本地 JWT
3. 关闭事件 WebSocket
4. 返回登录页

## 10. 错误码建议

建议统一错误码：

- `unauthorized`
- `invalid_credentials`
- `token_expired`
- `invalid_token`
- `agent_unauthorized`
- `agent_id_not_allowed`
- `invalid_agent_token`
- `invalid_agent_token_map`

这样前端和 agent 侧都能更清晰处理失败路径。

## 11. 安全要求

## 11.1 密码

- 当前允许通过 env 明文配置
- 但日志中绝不能打印密码
- 后续建议演进为 hash 校验

## 11.2 JWT

- JWT 密钥只在运行内存中存在
- 不能写 env
- 不能写文件
- 不能写数据库

## 11.3 Agent token

- 必须足够随机
- 不允许使用短、可猜测字符串
- 日志中只能显示掩码或前缀

## 11.4 文件权限边界

认证接入完成后，仍然必须保留现有本地路径安全控制：

- `root_dirs` 限制
- 路径规范化
- 防目录穿越
- zip/unzip 安全校验

认证不能替代本地文件系统安全边界。

## 12. 主要限制

当前设计明确接受以下限制：

### 12.1 Server 重启后全体重新登录

这是方案刻意保留的行为。

收益：

- 实现简单
- 不需要会话落盘
- 不需要持久化 JWT 密钥

### 12.2 Agent token 更新需要改 env

这意味着：

- agent token 管理偏手工
- 更新 token 需要改配置并重启 server

当前阶段可以接受。

### 12.3 没有复杂 agent 生命周期管理

当前不做：

- 配对码
- 在线轮换
- 动态授权后台

先解决“不能裸奔”比先做“完整设备平台”更重要。

## 13. 测试建议

至少需要覆盖以下场景：

### 13.1 Web 登录

- 正确用户名密码登录成功
- 错误用户名密码登录失败
- 无 JWT 访问受保护 API 返回 `401`
- 登出后 JWT 立即失效

### 13.2 JWT 生命周期

- `server` 重启前签发的 JWT 在重启后失效
- 过期 JWT 无法继续访问 API

### 13.3 WebSocket

- 无认证首帧时连接超时断开
- 非法 JWT 首帧时连接被拒绝
- 合法 JWT 首帧后可正常接收事件

### 13.4 Agent 授权

- 合法 `agent_id + token` 可注册成功
- 非法 token 注册失败
- 未配置的 `agent_id` 注册失败
- 格式错误的 `ONEKEY_AGENT_TOKENS_MAP` 启动时报错

## 14. 推荐落地顺序

建议按以下顺序实施：

1. `server` 增加认证相关 env 解析
2. `server` 启动时生成内存 JWT 密钥
3. `server` 增加内存活动登录态表
4. 实现 `/api/auth/login` `/api/auth/logout` `/api/auth/me`
5. 给现有 HTTP API 加 JWT 中间件
6. 给事件 WebSocket 加首帧 JWT 鉴权
7. 给 `/ws/agent` 增加静态 Bearer token 校验
8. `web` 增加登录页与 JWT 持有逻辑
9. 补测试和 README

## 15. 设计结论

这套设计的核心结论可以压缩成四句话：

- Web 用 `Basic Auth` 登录换 JWT
- 后续 Web API 和事件通道统一使用 JWT
- JWT 密钥和活动登录态只存在 `server` 运行内存，重启即全部失效
- agent 使用 env 预置的静态 Bearer token，server 通过 `ONEKEY_AGENT_TOKENS_MAP` 校验 `agent_id -> token` 映射

这版设计比之前的持久化会话与 agent 配对方案明显更轻，更适合当前项目阶段直接落地。
