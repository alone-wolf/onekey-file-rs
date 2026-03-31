# onekey-files-rs

一个使用 Rust 开发的远程文件访问工具，当前包含：

- `server`
  - 基于 `axum`，负责 agent 接入、HTTP API、WebSocket 事件推送、文件传输中转。
- `agent`
  - 基于 `tokio`，主动连接 server，负责本地文件系统操作和文件传输。
- `web`
  - 当前由 server 直接提供静态页面，用于查看 agent、浏览文件、执行基础操作。

当前已实现：

- agent 注册、心跳、断线重连
- 浏览目录、查询文件元数据
- `mkdir`
- `rename`
- `move`
- `delete`
- 上传文件
- 下载文件
- `zip`
- `unzip`
- 基础 Web 管理页面

当前不包含认证与鉴权。不要直接长期暴露到公网。

## 仓库结构

```text
Cargo.toml
crates/
  common/
  server/
  agent/
web/
docs_design/
docs_dev/
```

## 环境要求

- Rust stable
- Cargo

建议先确认：

```bash
rustc --version
cargo --version
```

## 构建与测试

```bash
cargo check --workspace
cargo test --workspace
```

## Server 配置

Server 从环境变量读取配置。

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `ONEKEY_SERVER_LISTEN` | `127.0.0.1:8080` | Server 监听地址 |
| `ONEKEY_REQUEST_TIMEOUT_SECS` | `10` | 普通请求超时时间 |
| `ONEKEY_HEARTBEAT_TIMEOUT_SECS` | `10` | Agent 心跳超时时间 |
| `ONEKEY_MAX_TRANSFER_CONCURRENCY` | `4` | 预留的最大传输并发数 |

### Server 启动示例

最小启动：

```bash
cargo run -p onekey-files-server
```

带日志和自定义监听地址：

```bash
RUST_LOG=info \
ONEKEY_SERVER_LISTEN=127.0.0.1:8080 \
ONEKEY_REQUEST_TIMEOUT_SECS=10 \
ONEKEY_HEARTBEAT_TIMEOUT_SECS=10 \
ONEKEY_MAX_TRANSFER_CONCURRENCY=4 \
cargo run -p onekey-files-server
```

启动后可访问：

- Web 页面：`http://127.0.0.1:8080/`
- 健康检查：`http://127.0.0.1:8080/healthz`
- Agent 接入地址：`ws://127.0.0.1:8080/ws/agent`

## Agent 配置

Agent 也从环境变量读取配置。

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `ONEKEY_AGENT_SERVER_URL` | `ws://127.0.0.1:8080/ws/agent` | Server 的 agent WebSocket 地址 |
| `ONEKEY_AGENT_ID` | `agent-dev-001` | Agent 唯一标识 |
| `ONEKEY_AGENT_DISPLAY_NAME` | `Local Agent` | Web 上显示的名称 |
| `ONEKEY_AGENT_HOSTNAME` | 当前系统 `OS` 字符串 | Agent 主机名展示字段 |
| `ONEKEY_AGENT_ROOT_DIRS` | 当前工作目录 | 允许暴露的根目录，多个目录使用英文逗号分隔 |
| `ONEKEY_AGENT_HEARTBEAT_SECS` | `3` | 心跳发送间隔 |
| `ONEKEY_AGENT_RECONNECT_SECS` | `2` | 断线重连间隔 |

说明：

- `ONEKEY_AGENT_ROOT_DIRS` 很重要，agent 只能访问这些根目录之内的路径。
- 多个根目录示例：
  - `/data,/tmp/demo`
- 如果不配置 `ONEKEY_AGENT_ROOT_DIRS`，默认暴露 agent 进程的当前工作目录。

### Agent 启动示例

最小启动：

```bash
cargo run -p onekey-files-agent
```

指定连接地址和暴露目录：

```bash
RUST_LOG=info \
ONEKEY_AGENT_SERVER_URL=ws://127.0.0.1:8080/ws/agent \
ONEKEY_AGENT_ID=agent-local-01 \
ONEKEY_AGENT_DISPLAY_NAME="Local Files" \
ONEKEY_AGENT_ROOT_DIRS=/tmp/onekey-demo \
ONEKEY_AGENT_HEARTBEAT_SECS=3 \
ONEKEY_AGENT_RECONNECT_SECS=2 \
cargo run -p onekey-files-agent
```

多个根目录示例：

```bash
RUST_LOG=info \
ONEKEY_AGENT_SERVER_URL=ws://127.0.0.1:8080/ws/agent \
ONEKEY_AGENT_ID=agent-local-02 \
ONEKEY_AGENT_ROOT_DIRS=/tmp/onekey-demo,/tmp/onekey-share \
cargo run -p onekey-files-agent
```

## 最小运行示例

下面是一套本地联调步骤。

### 1. 准备一个测试目录

```bash
mkdir -p /tmp/onekey-demo/docs
echo "hello onekey" > /tmp/onekey-demo/hello.txt
echo "notes" > /tmp/onekey-demo/docs/note.txt
```

### 2. 启动 server

终端 A：

```bash
RUST_LOG=info \
ONEKEY_SERVER_LISTEN=127.0.0.1:8080 \
cargo run -p onekey-files-server
```

### 3. 启动 agent

终端 B：

```bash
RUST_LOG=info \
ONEKEY_AGENT_SERVER_URL=ws://127.0.0.1:8080/ws/agent \
ONEKEY_AGENT_ID=agent-local-01 \
ONEKEY_AGENT_DISPLAY_NAME="Local Demo Agent" \
ONEKEY_AGENT_ROOT_DIRS=/tmp/onekey-demo \
cargo run -p onekey-files-agent
```

### 4. 打开 Web 页面

浏览器访问：

```text
http://127.0.0.1:8080/
```

你应该能看到：

- agent 列表
- 文件浏览页面
- 上传、下载、`mkdir`、`rename`、`move`、`delete`
- `zip`、`unzip`
- 任务事件列表

## 常用 API

### 查询在线 agent

```bash
curl http://127.0.0.1:8080/api/agents
```

### 列目录

```bash
curl "http://127.0.0.1:8080/api/agents/agent-local-01/files?path=/tmp/onekey-demo"
```

### 查询文件元数据

```bash
curl "http://127.0.0.1:8080/api/agents/agent-local-01/file/stat?path=/tmp/onekey-demo/hello.txt"
```

### 创建目录

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/mkdir \
  -H "content-type: application/json" \
  -d '{"path":"/tmp/onekey-demo/new-dir"}'
```

### 重命名

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/rename \
  -H "content-type: application/json" \
  -d '{"path":"/tmp/onekey-demo/hello.txt","new_name":"hello-renamed.txt","overwrite":false}'
```

### 移动

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/move \
  -H "content-type: application/json" \
  -d '{"src_path":"/tmp/onekey-demo/hello-renamed.txt","dst_path":"/tmp/onekey-demo/docs/hello-renamed.txt","overwrite":false}'
```

### 删除

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/delete \
  -H "content-type: application/json" \
  -d '{"path":"/tmp/onekey-demo/docs/hello-renamed.txt","recursive":false}'
```

### 上传文件

```bash
curl -X POST "http://127.0.0.1:8080/api/agents/agent-local-01/file/upload?path=/tmp/onekey-demo/uploaded.txt" \
  --data-binary @./Cargo.toml
```

### 下载文件

```bash
curl "http://127.0.0.1:8080/api/agents/agent-local-01/file/download?path=/tmp/onekey-demo/uploaded.txt" \
  -o downloaded.txt
```

### 压缩

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/zip \
  -H "content-type: application/json" \
  -d '{"task_id":"","source_paths":["/tmp/onekey-demo/docs"],"target_path":"/tmp/onekey-demo/archive.zip","overwrite":true}'
```

### 解压

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/unzip \
  -H "content-type: application/json" \
  -d '{"task_id":"","archive_path":"/tmp/onekey-demo/archive.zip","target_dir":"/tmp/onekey-demo/unzipped","overwrite":true}'
```

### 查看任务状态

```bash
curl http://127.0.0.1:8080/api/tasks
curl http://127.0.0.1:8080/api/tasks/<task_id>
```

## 日志

server 和 agent 都使用 `tracing`，推荐启动时带上：

```bash
RUST_LOG=info
```

如果要看更细粒度日志，可以用：

```bash
RUST_LOG=debug
```

## 当前限制

- 没有认证与授权
- 不支持断点续传
- `zip/unzip` 仅支持 `zip`
- Web 页面是基础管理界面，不是完整产品 UI
- 任务状态目前以最小实现为主

## 设计与任务文档

- 设计规划：[docs_design/README.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/README.md)
- 开发任务：[docs_dev/README.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_dev/README.md)
