# 单用户 + Agent 授权验证规划

本文件用于整理当前项目下一阶段更轻量、可快速落地的认证授权方案。

这一版方案放弃了较重的：

- 数据库存储用户与会话
- agent 配对码
- agent 长期凭据落库
- 复杂撤销与轮换模型

转而采用更贴合当前项目体量的设计：

- `agent -> server` 使用静态 `Bearer Token`
- `web` 使用用户名密码 `Basic Auth` 登录
- 登录成功后由 `server` 签发 `JWT`
- Web 后续访问使用 `JWT Bearer`
- 用户登录态与 JWT 有效状态只保存在 `server` 运行内存中
- `server` 重启后，所有 JWT 与登录态立即失效

## 1. 目标

本方案主要解决以下问题：

- 阻止未授权浏览器直接访问 Web API
- 阻止未授权 agent 直接接入 server
- 控制实现复杂度，不引入数据库与重型账号系统
- 保持后续向更完整认证体系演进的可能性

## 2. 设计结论

本方案的核心结论如下：

### 2.1 Web 用户认证

- 只支持单用户管理员
- 用户名和密码通过 `env` 配置
- 浏览器通过 `Basic Auth` 调用登录接口
- `server` 校验成功后签发 JWT
- 后续 API 和事件通道统一使用 `Bearer JWT`

### 2.2 Agent 授权

- 每个 agent 使用预配置的静态 Bearer token
- token 通过 `env` 输入到 `server`
- agent 启动时通过 `env` 配置自身 `agent_id` 和 `agent_token`
- `server` 校验 `agent_id -> token` 的匹配关系后，才允许注册上线

### 2.3 登录态存储

- JWT 不保存在 env 中
- JWT 签名密钥在 server 启动时动态生成，仅存在于运行内存
- 当前有效登录态也只保存在运行内存
- server 重启后：
  - 所有 JWT 立即失效
  - 所有用户需要重新登录

这正是当前方案刻意保留的行为，而不是副作用。

## 3. 非目标

当前阶段明确不追求以下能力：

- 多用户账号系统
- 第三方登录
- Cookie Session 落库
- JWT 持久化
- agent 配对码
- agent token 轮换平台
- 多租户
- RBAC / ABAC
- 目录级 ACL
- 面向公网的复杂分享权限体系

## 4. 推荐边界划分

建议把认证边界拆成两条线：

### 4.1 浏览器到 Server

目标：

- 只有通过用户名密码登录并拿到 JWT 的用户，才能访问受保护接口

边界：

- 登录接口使用 `Basic Auth`
- 业务 API 使用 `Bearer JWT`
- WebSocket 事件通道使用 `JWT`

### 4.2 Agent 到 Server

目标：

- 只有预先配置过 token 的 agent，才能建立长连接

边界：

- `agent_id` 仅是逻辑标识
- 真正的授权依据是 `agent_id` 与静态 token 的匹配关系

## 5. Web 认证方案

## 5.1 登录流程

推荐流程：

1. 浏览器调用 `POST /api/auth/login`
2. 请求头携带：
   - `Authorization: Basic base64(username:password)`
3. `server` 从 env 中读取管理员用户名和密码并校验
4. 校验成功后，`server` 生成 JWT
5. `server` 同时把该 JWT 对应的会话登记到内存态
6. 浏览器收到 JWT 后，后续请求统一使用：
   - `Authorization: Bearer <jwt>`

## 5.2 为什么只在登录时使用 Basic Auth

不建议让前端在所有请求上都直接复用用户名密码。

更合理的方式是：

- `Basic Auth` 只用于换取 JWT
- 后续业务请求统一带 `Bearer JWT`

这样可以避免：

- 浏览器长时间反复发送明文用户名密码
- 前端业务请求层反复拼接 Basic 头
- WebSocket 场景下 Basic Auth 适配混乱

## 5.3 用户配置

最小方案建议：

```env
ONEKEY_WEB_USERNAME=admin
ONEKEY_WEB_PASSWORD=your-password
```

如果要更安全一点，可以后续切换为：

```env
ONEKEY_WEB_USERNAME=admin
ONEKEY_WEB_PASSWORD_HASH=...
ONEKEY_WEB_PASSWORD_HASH_ALGO=argon2
```

但当前规划允许先从明文密码 env 起步。

## 6. JWT 方案

## 6.1 JWT 作用

JWT 用于：

- Web HTTP API
- WebSocket 事件通道

不用于：

- agent 接入授权

## 6.2 JWT 生成与有效性

建议：

- `server` 启动时生成一份随机 JWT 签名密钥
- 该密钥只存在于当前进程内存
- 不写 env
- 不写文件
- 不落数据库

因此：

- 旧 JWT 只能在当前 server 进程生命周期内有效
- server 重启后，旧 JWT 必然失效

## 6.3 JWT claims 建议

最小建议字段：

- `sub`
- `username`
- `iat`
- `exp`
- `jti`

其中：

- `jti`
  - 用于在内存中索引当前活动登录态

## 6.4 JWT 有效期

建议先做短期 token：

- `1h`
- 或 `8h`

短期 token 更符合“server 重启即全部重新登录”的定位。

## 6.5 内存会话模型

虽然使用 JWT，但仍建议在 server 内存中保存活动会话表，例如：

- `jti -> session`

最小字段：

- `username`
- `issued_at`
- `expires_at`
- `last_seen_at`

校验 JWT 时建议同时检查：

- JWT 验签是否通过
- `exp` 是否过期
- `jti` 是否仍存在于内存活动会话表中

这样才能支持：

- 登出即失效
- server 内主动清理会话
- server 重启即全部失效

如果只做纯无状态 JWT，则登出行为会弱很多。

## 7. WebSocket 认证方案

浏览器原生 WebSocket 不适合稳定地自定义 `Authorization` 头。

当前建议采用：

- WebSocket 建立后，第一条消息发送认证包

例如：

```json
{
  "type": "auth",
  "token": "<jwt>"
}
```

server 行为：

- 未收到认证消息前，不推送业务事件
- JWT 校验通过后，才开始建立事件订阅
- 校验失败则直接断开连接

不建议：

- 把 JWT 放到 URL query 中

因为：

- 更容易进入日志
- 更容易被复制和泄漏

## 8. Agent 授权方案

## 8.1 基本模型

agent 授权采用静态 Bearer token 模式。

每个 agent 启动时需要提供：

- `agent_id`
- `agent_token`

server 侧通过 env 预置允许接入的 agent token 映射。

## 8.2 为什么采用静态 token

优点：

- 足够轻
- 落地快
- 不需要数据库
- 不需要配对流程
- 不需要复杂 agent 管理后台才能起步

限制：

- 改 token 需要改配置并重启
- 不适合复杂大规模设备管理

但这与当前项目阶段是匹配的。

## 8.3 Agent 校验规则

server 应至少校验：

- 提交的 `agent_id` 是否存在于允许列表
- 该 `agent_id` 对应的 token 是否匹配

不建议只校验：

- “token 存在即可”

因为必须保持：

- `agent_id -> token` 一一对应

## 9. 多 Agent token 的 env 设计

这是本方案里最需要先定清楚的一点。

推荐使用单个字符串 env 来描述映射关系：

```env
ONEKEY_AGENT_TOKENS_MAP=agent-a:token-a;agent-b:token-b
```

优点：

- 结构清晰
- 多 agent 可扩展
- 一行即可描述全部 agent token
- 不需要 JSON 转义
- 不需要扫描动态前缀 env

agent 侧则分别配置：

```env
ONEKEY_AGENT_ID=agent-a
ONEKEY_AGENT_TOKEN=token-a
ONEKEY_AGENT_SERVER_URL=ws://127.0.0.1:8080/ws/agent
```

推荐解析规则：

- 先按 `;` 拆分每个 agent 项
- 每项再按第一个 `:` 拆成：
  - `agent_id`
  - `token`
- 空项忽略
- 重复 `agent_id` 视为配置错误
- 缺少 `:` 或 token 为空时视为配置错误

示例：

```env
ONEKEY_AGENT_TOKENS_MAP=agent-a:token-a;agent-b:token-b;agent-c:token-c
```

当前规划先不扩展更多字段，只保留最小映射：

- `agent_id -> token`

## 10. Server 运行内存状态

当前方案不做认证数据落盘，因此 server 需要在运行内存中维护两类状态：

### 10.1 Web 活动登录态

建议结构：

- `jti -> session_info`

其中 `session_info` 至少包含：

- `username`
- `issued_at`
- `expires_at`
- `last_seen_at`

### 10.2 Agent 允许列表

agent 允许列表来自 env，并在启动时读入内存：

- `agent_id -> token`

这一部分不是运行时动态生成的登录态，而是启动配置。

## 11. API 规划

建议新增：

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

其中：

- `login`
  - 输入：`Basic Auth`
  - 输出：JWT 与当前用户信息
- `logout`
  - 使当前 JWT 对应的 `jti` 从内存中失效
- `me`
  - 用于前端刷新后确认当前 JWT 是否仍有效

现有这些 API 应纳入 JWT 保护：

- `/api/agents`
- `/api/tasks`
- `/api/tasks/{task_id}`
- `/api/agents/{agent_id}/files`
- `/api/agents/{agent_id}/file/*`
- `/api/ws/events`

agent 接入入口：

- `/ws/agent`

应纳入静态 Bearer token 校验。

## 12. Web 端交互规划

Web 至少需要补以下能力：

### 12.1 登录页

- 用户名输入
- 密码输入
- 登录失败提示

### 12.2 登录成功后

- 前端保存 JWT
- 后续 HTTP 请求附带 `Bearer JWT`
- WebSocket 连接成功后立即发送 JWT 认证消息

### 12.3 刷新页面

页面刷新后：

- 如果前端本地仍保存 JWT
  - 调用 `/api/auth/me`
- 若有效
  - 恢复主界面
- 若无效
  - 回到登录页

### 12.4 登出

- 前端调用 `/api/auth/logout`
- 清理本地 JWT
- 关闭事件 WebSocket
- 返回登录页

## 13. 前端 JWT 存放建议

当前阶段更建议：

- 放 `sessionStorage`

优点：

- 浏览器标签页关闭后自然失效
- 与“server 重启即全部失效”的方案风格一致

如果后续希望跨标签页或更持久，也可以再考虑 `localStorage`，但当前不建议优先。

## 14. Agent 端配置规划

Agent 侧新增或明确以下配置：

- `ONEKEY_AGENT_ID`
- `ONEKEY_AGENT_TOKEN`
- `ONEKEY_AGENT_SERVER_URL`

Agent 注册时应提交：

- `agent_id`
- 基础主机信息
- Bearer token

如果 token 错误：

- agent 日志要明确输出“unauthorized”
- 不应被当成正常上线节点

## 15. 安全细节建议

### 15.1 JWT 密钥

- 由 server 启动时动态生成
- 不写 env
- 不写文件
- 仅保存在运行内存

这是本方案的重要约束：

- server 重启 = JWT 全部失效

### 15.2 密码

- 当前允许从 env 明文读取
- 但日志中不能打印密码
- 后续建议演进为 hash 校验

### 15.3 Agent token

- 必须足够长且随机
- 不要使用短、可猜测字符串
- 日志中只显示掩码或前缀

### 15.4 API

- 认证失败统一返回明确错误码
- 所有文件相关接口在认证之外，仍要保留原有路径安全控制

认证不能替代：

- `root_dirs` 限制
- 路径规范化
- zip/unzip 的安全校验

## 16. 主要限制与接受的代价

当前方案明确接受以下代价：

### 16.1 Server 重启后全体重新登录

这是刻意设计，不是问题。

收益：

- 不需要持久化 JWT
- 不需要数据库会话表
- 实现简单

### 16.2 Agent token 变更需要改 env

这意味着：

- 多 agent token 管理偏手工
- 更新 token 需要改配置并重启服务

当前阶段可以接受。

### 16.3 无复杂撤销体系

当前方案不追求：

- 在线 token 轮换
- 配对码
- 动态 agent 授权后台

先把“最小安全基线”做出来更重要。

## 17. 推荐实施顺序

建议按以下顺序推进：

### 阶段 A：Server 认证基础

- 增加 env 配置解析
- 增加运行时 JWT 密钥生成
- 增加内存态登录会话表

### 阶段 B：Web 登录闭环

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- JWT 鉴权中间件

### 阶段 C：Web 前端接入

- 登录页
- JWT 持有
- 页面刷新恢复
- 登出
- WebSocket 鉴权消息

### 阶段 D：Agent 授权闭环

- `server` 读取 `ONEKEY_AGENT_TOKENS_MAP`
- `/ws/agent` 接入 Bearer token 校验
- agent 注册请求附带 token

### 阶段 E：测试与文档

- 认证失败路径测试
- agent token 错误测试
- README 与部署说明补齐

## 18. 推荐结论

相较于上一版更重的“数据库 + 配对 + 持久化 token”方案，当前这版更适合现阶段项目：

- 简单
- 可快速落地
- 足够解决当前“完全无认证”的主要风险
- 保留后续继续升级的空间

可以压缩成一句话：

- Web 用 `Basic Auth` 登录换 JWT
- JWT 只存在 server 运行内存并随重启失效
- agent 用静态 Bearer token
- 用户名密码和 agent token 映射都通过 env 配置

## 19. 后续文档建议

如果接受本方案，下一步建议：

- 重写 `docs_design/007-single_user_agent_auth.md`
  - 对齐这版轻量方案
- 然后再重新拆 `docs_dev`
  - 不要复用上一版较重的任务拆分
