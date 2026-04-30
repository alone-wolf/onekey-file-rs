# Agent / Server 日志标准化设计

本文件用于规划 `agent` 与 `server` 的标准化日志输出能力，目标是在保持当前 `tracing` 技术栈不变的前提下，补齐“可读、可检索、可回归”的运行日志体系。

## 1. 背景

当前项目已经接入了基础 `tracing`：

- `agent` 和 `server` 启动时都通过 `tracing_subscriber::fmt()` 初始化日志输出。
- 已存在少量连接级日志，例如：
  - agent 注册发送
  - agent 断连
  - 心跳超时
  - 部分下载失败

但目前仍存在明显不足：

- 文件操作生命周期日志不完整
- 日志字段不统一
- 很多业务执行成功时没有明确终端输出
- 无法稳定区分：
  - 开始
  - 成功
  - 失败
  - 拒绝
  - 超时
- 后续若要接入 JSON 日志或聚合检索，当前格式不够稳定

因此需要设计一套统一的日志标准，并逐步应用到 `agent` 和 `server`。

## 2. 目标

本设计主要解决以下问题：

1. `agent` 在执行文件操作、上传下载、压缩解压等任务时，终端中应明确显示执行状态
2. `server` 对连接、鉴权、任务流转、转发链路应有统一日志
3. 日志既适合开发阶段人工阅读，也具备结构化字段，便于后续切换 JSON 输出
4. 避免敏感信息泄漏

## 3. 非目标

本阶段不包含以下内容：

- 不引入第二套日志框架
- 不接入外部日志平台
- 不做分布式 tracing 链路追踪
- 不实现复杂采样系统
- 不实现日志持久化策略设计

## 4. 总体方案

## 4.1 技术路线

继续使用当前的：

- `tracing`
- `tracing_subscriber`

不新增独立日志系统。

日志标准化工作主要包含两部分：

1. 统一日志事件模型
2. 在关键执行点补齐结构化日志

## 4.2 核心原则

所有关键日志都应尽量满足：

- 有明确事件名
- 有统一状态语义
- 有稳定字段
- 可通过 `RUST_LOG` 控制详细程度
- 默认输出不泄漏敏感信息

## 5. 日志模型

## 5.1 统一事件结构

建议每条关键日志尽量遵循：

- `component`
- `event`
- `outcome`
- 若适用再补：
  - `agent_id`
  - `task_id`
  - `request_id`
  - `transfer_id`
  - `path`
  - `kind`
  - `duration_ms`
  - `bytes`
  - `error_code`

其中：

- `component`
  - 固定标识日志所属进程，例如 `agent` / `server`
- `event`
  - 固定事件名，例如 `file.rename`、`agent.register`、`web.login`
- `outcome`
  - 固定状态词，例如 `started`、`completed`、`failed`、`rejected`、`timeout`

## 5.2 状态词约定

建议统一使用以下状态词：

- `started`
- `completed`
- `failed`
- `rejected`
- `timeout`
- `scheduled`
- `connected`
- `disconnected`
- `accepted`

避免在不同模块中混用：

- `ok`
- `done`
- `success`
- `finish`

这类不稳定表述。

## 5.3 日志级别约定

建议统一约定：

- `INFO`
  - 生命周期正常事件
  - 文件操作开始/成功
  - 连接建立/关闭
  - 任务完成
- `WARN`
  - 可恢复异常
  - 心跳超时
  - 重试
  - 非法请求
  - 鉴权失败
- `ERROR`
  - 明确失败
  - 文件操作失败
  - 传输失败
  - 内部异常
- `DEBUG`
  - 调试细节
  - 状态变更细节
  - 请求转发细节
- `TRACE`
  - 高频协议明细
  - 包级别日志

## 6. Agent 侧日志规划

## 6.1 启动与连接

建议补齐以下事件：

- `agent.startup`
- `agent.connect.started`
- `agent.connect.connected`
- `agent.register.started`
- `agent.register.accepted`
- `agent.register.rejected`
- `agent.heartbeat.sent`
- `agent.heartbeat.ack`
- `agent.connection.disconnected`
- `agent.reconnect.scheduled`

建议字段：

- `component=agent`
- `agent_id`
- `server_url`
- `heartbeat_secs`
- `reconnect_secs`
- `root_dirs_count`
- `duration_ms`
- `error_code`

说明：

- 启动日志中不要打印完整 token
- `server_url` 可打印
- `root_dirs` 建议打印数量，必要时可在 `DEBUG` 级别打印具体值

## 6.2 文件操作日志

建议对每个文件操作都补齐生命周期日志：

- `file.list`
- `file.stat`
- `file.mkdir`
- `file.rename`
- `file.move`
- `file.delete`
- `file.hash`
- `file.zip`
- `file.unzip`

每个操作建议至少输出：

1. `started`
2. `completed`
3. `failed`

例如：

- `event=file.rename outcome=started`
- `event=file.rename outcome=completed`
- `event=file.rename outcome=failed`

建议字段：

- `component=agent`
- `agent_id`
- `event`
- `outcome`
- `path`
- 若适用：
  - `src_path`
  - `dst_path`
  - `algorithm`
  - `task_id`
  - `duration_ms`
  - `error_code`

## 6.3 传输日志

建议覆盖：

- `upload.started/completed/failed`
- `download.started/completed/failed`
- `transfer.progress`

字段建议：

- `transfer_id`
- `task_id`
- `path`
- `bytes_done`
- `bytes_total`
- `duration_ms`

### 进度日志节流

传输进度日志不能每个 chunk 都打。

建议规则：

- 默认每 10% 输出一次
- 或每 2 秒输出一次
- 完成时强制补一条最终统计

这样可以避免：

- 终端刷屏
- 日志文件膨胀过快

## 6.4 Agent 失败日志

失败日志建议统一包含：

- `event`
- `path`
- `error_code`
- `error`
- `duration_ms`

错误信息应保留业务可读性，但不要打印敏感内容。

## 7. Server 侧日志规划

## 7.1 启动与配置

建议增加：

- `server.startup`
- `server.auth.mode`
- `server.agent_auth.mode`

字段建议：

- `component=server`
- `listen_addr`
- `web_auth_enabled`
- `agent_auth_enabled`
- `jwt_expires_secs`
- `agent_token_count`

## 7.2 Web 鉴权日志

建议覆盖：

- `web.login.attempt`
- `web.login.succeeded`
- `web.login.failed`
- `web.logout.succeeded`
- `jwt.accepted`
- `jwt.rejected`
- `jwt.expired`

字段建议：

- `username`
- `jti`
- `remote_addr`
- `duration_ms`
- `error_code`

说明：

- 不打印密码
- 不打印完整 JWT
- `jti` 可以打印

## 7.3 Agent 接入日志

建议覆盖：

- `agent.register.attempt`
- `agent.register.accepted`
- `agent.register.rejected`
- `agent.heartbeat.received`
- `agent.heartbeat.timeout`
- `agent.disconnected`

字段建议：

- `agent_id`
- `display_name`
- `remote_addr`
- `root_dirs_count`
- `error_code`

## 7.4 HTTP API 与任务日志

建议增加：

- `api.request.started`
- `api.request.completed`
- `api.request.failed`
- `agent.request.forwarded`
- `agent.response.received`
- `task.seeded`
- `task.status.updated`
- `task.failed`

字段建议：

- `path`
- `method`
- `agent_id`
- `task_id`
- `request_id`
- `kind`
- `duration_ms`
- `error_code`

说明：

- 不是每个 HTTP 请求都必须记录成 access log
- 当前阶段优先记录业务关键动作

## 7.5 WebSocket 日志

建议覆盖：

- `events_ws.connected`
- `events_ws.authenticated`
- `events_ws.rejected`
- `events_ws.disconnected`
- `agent_ws.connected`
- `agent_ws.disconnected`

字段建议：

- `remote_addr`
- `agent_id`
- `duration_ms`
- `error_code`

## 8. 输出格式设计

## 8.1 默认输出

开发阶段建议默认保留人类可读文本输出。

例如：

```text
INFO component=agent event=file.rename outcome=started agent_id=agent-01 path=/data/a.txt
INFO component=agent event=file.rename outcome=completed agent_id=agent-01 path=/data/b.txt duration_ms=11
ERROR component=agent event=file.rename outcome=failed agent_id=agent-01 path=/data/a.txt error_code=already_exists duration_ms=3
```

## 8.2 可选 JSON 输出

为后续接入日志平台，建议预留：

```env
ONEKEY_LOG_FORMAT=text
```

后续可支持：

- `text`
- `json`

这样：

- 本地开发继续看 text
- 容器或平台部署切 json

## 8.3 Span 事件控制

后续如果使用 `#[instrument]` 或 span，可预留：

```env
ONEKEY_LOG_SPAN_EVENTS=off
```

未来可扩展：

- `off`
- `active`

当前阶段不是必须项，但建议在设计中预留。

## 9. 敏感信息约束

必须明确禁止打印以下内容：

- `ONEKEY_WEB_PASSWORD`
- JWT 原文
- `ONEKEY_AGENT_TOKEN`
- `ONEKEY_AGENT_TOKENS_MAP`
- 文件内容
- 上传/下载 chunk 内容

允许打印的替代信息：

- `token_present=true`
- `agent_token_configured=true`
- `jwt_present=true`
- `agent_token_count`
- `jti`

若后续确实需要辅助排查，可采用：

- 只打印 token 前几位和总长度

但当前阶段建议默认不打印任何 token 片段。

## 10. 落地建议

建议分四步推进。

## 10.1 第一步：日志标准与基础封装

内容：

- 定义统一事件命名规范
- 定义统一字段规范
- 如有必要，为常用日志写少量辅助函数或宏

目标：

- 先统一标准，不急着一次性改完全部调用点

## 10.2 第二步：补齐 Agent 操作日志

优先级最高。

原因：

- 用户当前最关注的是 agent 在终端中的执行反馈
- agent 直接执行文件操作，业务感知最强

优先覆盖：

- 文件操作
- 上传下载
- 压缩解压
- hash

## 10.3 第三步：补齐 Server 关键链路日志

优先覆盖：

- 登录
- JWT 校验
- agent 注册
- 任务状态
- 请求转发

## 10.4 第四步：日志格式切换与回归验证

内容：

- 增加 text/json 输出配置
- 补日志字段回归验证
- 检查敏感信息不会出现在日志中

## 11. 验收标准

完成后应满足：

1. agent 执行每个核心文件操作时，终端中都有明确开始/成功/失败日志
2. server 对登录、鉴权、agent 接入、任务流转都有统一日志
3. 关键日志都带稳定结构化字段
4. 默认日志中不泄漏 token、密码、文件内容
5. 使用 `RUST_LOG=info` 时即可看到主要操作状态

## 12. 风险与注意事项

## 12.1 日志过多

风险：

- 高频传输日志造成刷屏

措施：

- 进度日志必须节流
- chunk 级别日志只允许在 `TRACE`

## 12.2 字段不统一

风险：

- 不同模块各自命名

措施：

- 先定标准再批量改
- 审查时检查 `event/outcome` 是否一致

## 12.3 敏感信息泄漏

风险：

- 鉴权失败时误打印 header 或 token

措施：

- 明确禁止打印完整认证材料
- 对认证相关日志做专项 review

## 13. 推荐后续任务

建议后续拆分成如下开发任务：

1. `logging` 标准与输出格式基础改造
2. `agent` 文件操作和传输日志补齐
3. `server` 鉴权和连接日志补齐
4. `server` 任务流转与转发日志补齐
5. 日志回归验证与敏感字段检查
