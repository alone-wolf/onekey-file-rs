# 总体架构设计

## 1. 目标与原则

### 1.1 产品目标

这是一个远程文件访问系统，不追求“全能远控”，而是优先把以下能力做好：

- 远程浏览目录。
- 远程上传和下载文件。
- 基础文件管理操作。
- 支持文件或目录移动、压缩、解压。
- 清晰的在线状态与传输状态。

### 1.2 设计原则

- `Agent` 尽量薄，但必须稳定。
- `Server` 负责控制面，不承担重度持久化。
- 一期先实现最短闭环，不为未来复杂能力过度设计。
- 协议要清晰、可调试、可版本化。
- 文件传输必须流式处理，避免整文件落内存。

## 2. 系统上下文

```text
Web Client
    |
    | HTTP / WebSocket
    v
Server (Axum)
    |
    | WebSocket
    v
Agent (Tokio Runtime)
    |
    v
Local File System
```

系统中的访问路径统一经过 `server`：

- 浏览器不直接连接 agent。
- agent 主动连接 server，并长期保持在线。
- server 统一管理会话、转发命令、汇聚状态。

## 3. 三端职责划分

### 3.1 Agent 职责

- 启动后主动连接 server。
- 上报自身基础信息：
  - `agent_id`
  - hostname
  - OS
  - version
  - 支持能力
- 接收 server 下发的文件任务。
- 执行本地文件系统操作。
- 将结果、错误、进度、文件数据流回传给 server。
- 维护心跳、断线重连、限流与并发控制。

Agent 不负责：

- 用户认证。
- 多端协同状态管理。
- 页面逻辑。
- 长期保存业务任务记录。

### 3.2 Server 职责

- 管理 agent 长连接。
- 管理 client 会话。
- 提供 web API 与事件推送。
- 将 client 请求编排为 agent 可执行任务。
- 维护请求与响应关联关系。
- 对文件上传下载做流式中转。
- 提供基础审计日志与运行指标。

Server 不负责：

- 长期保存文件内容。
- 本地直接访问被控机器文件系统。
- 在一期内做复杂权限系统。

### 3.3 Client/Web 职责

- 展示 agent 在线状态。
- 浏览文件树与文件详情。
- 发起上传、下载、删除、重命名、移动、压缩、解压等操作。
- 接收任务进度和错误提示。
- 管理当前会话下的操作上下文。

一期建议以 `Web` 为主客户端。若后续需要桌面体验，可基于同一套 server API 追加 `Tauri` 或其他桌面壳。

## 4. 核心模块拆分

### 4.1 Agent 模块

建议拆分为：

- `connection`
  - WebSocket 建连、重连、心跳、收发循环。
- `protocol`
  - 消息编解码、版本字段、错误码。
- `fs`
  - 目录读取、文件元数据、文件读写、删除、重命名、移动、创建目录、压缩、解压。
- `transfer`
  - 文件分块读取/写入、进度统计、取消控制。
- `task`
  - 任务分发、并发限制、超时控制。
- `state`
  - agent 本地状态、运行信息、能力声明。

### 4.2 Server 模块

建议拆分为：

- `api`
  - HTTP 路由，供 web client 调用。
- `ws_agent`
  - agent WebSocket 接入。
- `ws_client`
  - client 事件通道。
- `registry`
  - 在线 agent 注册表。
- `session`
  - client 会话与请求上下文管理。
- `dispatcher`
  - 将请求路由给目标 agent。
- `transfer_relay`
  - 处理上传下载流式中转。
- `task_store`
  - 记录短期任务状态。
- `audit`
  - 操作日志、错误日志、关键指标。

### 4.3 Web 模块

- `agent list`
  - 在线节点列表。
- `file explorer`
  - 目录树、文件表格、面包屑。
- `transfer panel`
  - 上传下载及压缩解压任务状态。
- `operation feedback`
  - 错误提示、重试、刷新。

## 5. 核心数据对象

一期建议统一定义共享数据模型，放入 `common` crate。

### 5.1 AgentNode

```text
agent_id
display_name
hostname
os
arch
version
status
last_seen_at
capabilities
```

### 5.2 FileEntry

```text
path
name
file_type
size
modified_at
readonly
```

### 5.3 FileTask

```text
task_id
agent_id
kind
path
status
created_at
updated_at
error
```

`kind` 可包含：

- `list_dir`
- `download`
- `upload`
- `delete`
- `rename`
- `move`
- `mkdir`
- `zip`
- `unzip`

### 5.4 TransferSession

```text
transfer_id
task_id
direction
bytes_total
bytes_done
started_at
finished_at
status
```

## 6. 关键链路设计

### 6.1 Agent 上线

1. Agent 启动，读取配置。
2. Agent 主动连接 server。
3. 连接建立后发送 `hello/register`。
4. Server 校验协议版本，登记 agent 在线状态。
5. Server 返回确认消息与心跳周期。
6. Agent 开始心跳和命令监听。

### 6.2 浏览目录

1. Web 调用 server 的列目录 API。
2. Server 生成 `task_id` 并转发给目标 agent。
3. Agent 读取本地目录，返回文件列表。
4. Server 将结果返回给 Web，并写入短期任务状态。

### 6.3 下载文件

1. Web 向 server 发起下载请求。
2. Server 向 agent 下发下载任务。
3. Agent 按块读取文件并通过 WebSocket 发送数据块。
4. Server 不落盘，直接将数据流写入 HTTP response。
5. Web 浏览器接收下载流。

### 6.4 上传文件

1. Web 向 server 发起上传。
2. Server 创建上传任务并通知 agent 预创建目标文件。
3. 浏览器把文件内容上传到 server。
4. Server 将上传流按块中转给 agent。
5. Agent 逐块写入目标文件，最终返回完成状态。

### 6.5 移动文件或目录

1. Web 向 server 发起移动请求。
2. Server 生成 `task_id` 或直接发起同步请求给 agent。
3. Agent 校验源路径和目标路径是否合法。
4. Agent 执行移动；若无法原子移动，则按约定退化处理。
5. Server 将结果返回给 Web，并更新任务状态。

### 6.6 压缩文件或目录

1. Web 向 server 发起压缩请求。
2. Server 创建异步任务并转发给 agent。
3. Agent 遍历源文件或目录，生成目标压缩包。
4. Agent 持续回报任务进度。
5. Server 将进度和最终结果推送给 Web。

### 6.7 解压文件

1. Web 向 server 发起解压请求。
2. Server 创建异步任务并转发给 agent。
3. Agent 校验压缩包路径与解压目标路径。
4. Agent 执行解压，并对非法写出路径进行拦截。
5. Server 将进度和最终结果推送给 Web。

## 7. 一期技术选型建议

### 7.1 Rust Workspace

建议从单 crate 尽快升级为 workspace：

```text
Cargo.toml
crates/
  common/
  server/
  agent/
web/
docs_design/
```

### 7.2 服务端

- Runtime: `tokio`
- Web Framework: `axum`
- WebSocket: `axum::extract::ws` 或 `tokio-tungstenite`
- Serialization: `serde`, `serde_json`
- Stream: `tokio-stream`, `futures`
- Tracing: `tracing`, `tracing-subscriber`
- Error: `thiserror`, `anyhow`
- ID: `uuid`
- Time: `time` 或 `chrono`

### 7.3 Agent

- Runtime: `tokio`
- WS Client: `tokio-tungstenite`
- File IO: `tokio::fs`
- Retry/Backoff: 可自实现或后续引入轻量库

### 7.4 Web

Web 技术栈可以独立于 Rust。建议优先选择成熟前端方案，例如：

- `React + Vite`
- UI 组件保持轻量，优先完成文件管理流程

如果你希望“三端尽量统一技术栈”，后续也可以考虑用 `Tauri` 包装桌面端。

## 8. 设计边界与现实约束

### 8.1 一期不做认证的影响

不做认证不是“什么都不考虑”，而是意味着：

- 一期只能用于开发环境、演示环境、受控网络。
- 必须在文档和部署说明中明确警告。
- 默认不要开放到公网。
- 后续协议字段要预留认证扩展位，避免未来推倒重来。

### 8.2 文件传输边界

一期建议：

- 先支持中小文件稳定传输。
- 采用固定或自适应 chunk。
- 不做断点续传。
- 不做秒传。
- 不做跨任务的去重缓存。

对于 `zip` / `unzip`：

- 一期只建议支持 `zip` 格式。
- 优先支持常见单文件和目录压缩场景。
- 不做密码压缩包。
- 不做超大压缩包专项优化。

### 8.3 路径安全

即便一期不做用户认证，也要在 agent 侧做基础路径安全控制：

- 规范化路径。
- 防止非法路径跳转。
- 明确是否允许访问根目录。
- 对危险操作保留额外保护开关。
- `move` 需要阻止目录移动到自身子目录下。
- `unzip` 需要阻止压缩包路径穿越写出。

## 9. 后续演进方向

- 认证与授权。
- 多租户与设备分组。
- 断点续传。
- 大文件专门通道。
- 操作审计与回放。
- 文件搜索与索引。
- 局域网直连或 P2P 优化。
