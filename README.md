# onekey-files-rs

一个使用 Rust 开发的远程文件访问工具，当前包含：

- `server`
  - 基于 `axum`，负责 agent 接入、HTTP API、WebSocket 事件推送、文件传输中转。
- `agent`
  - 基于 `tokio`，主动连接 server，负责本地文件系统操作和文件传输。
- `web`
  - 当前由 server 直接提供静态页面，用于查看 agent、浏览文件、执行基础操作。

当前已实现：

- Web `Basic Auth` 登录
- JWT 鉴权与内存会话
- 事件 WebSocket 首帧 JWT 鉴权
- agent 静态 Bearer token 授权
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

当前 Web 技术栈状态：

- 旧版原生静态前端仍保留在 `web/static/` 作为迁移基线
- 新版 `Vue 3 + TypeScript + Vite` 前端位于 `web-ui/`
- 默认构建产物输出到 `web/dist/`
- `server` 在 `debug` 构建下以运行时静态托管方式提供 `web/dist/`
- `server` 在 `release` 构建下会把 `web/dist/` 静态资源嵌入二进制

## 仓库结构

```text
Cargo.toml
crates/
  common/
  server/
  agent/
web/
docs_design/
docs_plan/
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

如果要构建新的 Web 前端产物：

```bash
cd web-ui
npm install
npm run build
```

构建完成后会生成：

```text
web/dist/index.html
web/dist/app.js
web/dist/style.css
```

这些文件会作为 `server` 的统一前端产物来源：

- `debug`
  - `server` 在运行时直接从 `web/dist/` 读取
- `release`
  - `server` 在构建时把它们嵌入二进制

推荐使用方式：

```bash
cd web-ui
npm install
npm run build
```

然后：

- 本地调试

  ```bash
  cargo run -p onekey-files-server
  ```

- 发布构建

  ```bash
  cargo build --release -p onekey-files-server
  ```

说明：

- `release` 运行时不再依赖外部 `web/dist/`
- 但执行 `release` 构建前，仍需要先准备好 `web/dist/`

## 构建 Linux x86_64 版本

如果你要把当前项目构建成适用于 `Linux x86_64` 的版本，仓库里现在提供了统一脚本：

```bash
./scripts/build-linux-x86_64.sh
```

脚本会构建：

- `onekey-files-server`
- `onekey-files-agent`

并把产物统一输出到：

```text
dist/linux-x86_64/
```

其中默认还会附带：

- `onekey-file-agent.example.yaml`

### 前置条件

执行脚本前，先确保 `server` 发布态需要的前端产物已经存在：

```bash
cd web-ui
npm install
npm run build
cd ..
```

### 构建模式

- 当前主机如果本身就是 `Linux x86_64`
  - 脚本会直接调用本机 `cargo` 构建 `x86_64-unknown-linux-gnu`
- 当前主机如果不是 `Linux x86_64`，例如 `macOS`
  - 脚本会自动改用 `Docker` 的 `linux/amd64` 容器完成构建

这样做的原因是：

- 在 `macOS` 上直接执行 `cargo build --target x86_64-unknown-linux-gnu`
- 最终链接阶段会落到本机 `cc/ld`
- 本机链接器无法处理 Linux GNU ELF 目标

因此这里采用“原生 Linux 直编 + 非 Linux 主机容器化构建”的统一方案。

### 常用用法

只看将要执行的命令：

```bash
./scripts/build-linux-x86_64.sh --dry-run
```

指定 Docker 镜像：

```bash
ONEKEY_LINUX_X86_64_IMAGE=rust:latest ./scripts/build-linux-x86_64.sh
```

指定输出目录：

```bash
ONEKEY_LINUX_X86_64_OUTPUT_DIR=dist/release/linux-x86_64 ./scripts/build-linux-x86_64.sh
```

## Server 配置

Server 从环境变量读取配置。

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `ONEKEY_SERVER_LISTEN` | `127.0.0.1:8080` | Server 监听地址 |
| `ONEKEY_REQUEST_TIMEOUT_SECS` | `10` | 普通请求超时时间 |
| `ONEKEY_HEARTBEAT_TIMEOUT_SECS` | `10` | Agent 心跳超时时间 |
| `ONEKEY_MAX_TRANSFER_CONCURRENCY` | `4` | 预留的最大传输并发数 |
| `ONEKEY_WEB_USERNAME` | 空 | Web 单用户登录名；与 `ONEKEY_WEB_PASSWORD` 一起配置时开启 Web 登录 |
| `ONEKEY_WEB_PASSWORD` | 空 | Web 单用户登录密码 |
| `ONEKEY_JWT_EXPIRES_SECS` | `3600` | JWT 有效期，单位秒 |
| `ONEKEY_AGENT_TOKENS_MAP` | 空 | Agent 授权映射，格式 `agent-a:token-a;agent-b:token-b` |

说明：

- `ONEKEY_WEB_USERNAME` 和 `ONEKEY_WEB_PASSWORD` 同时存在时，所有业务 API 与事件通道都要求 JWT。
- `ONEKEY_AGENT_TOKENS_MAP` 非空时，agent 注册必须带 `ONEKEY_AGENT_TOKEN` 且与 `agent_id` 一一匹配。
- JWT 签名密钥仅存在于 server 运行内存中，`server` 重启后旧 JWT 全部失效。
- 如果不配置上述认证相关 env，当前仍保持兼容模式：Web API 不强制登录，agent 也不强制 token。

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
ONEKEY_WEB_USERNAME=admin \
ONEKEY_WEB_PASSWORD=change-me \
ONEKEY_JWT_EXPIRES_SECS=3600 \
ONEKEY_AGENT_TOKENS_MAP=agent-local-01:agent-local-01-token \
cargo run -p onekey-files-server
```

启动后可访问：

- Web 页面：`http://127.0.0.1:8080/`
- 健康检查：`http://127.0.0.1:8080/healthz`
- Agent 接入地址：`ws://127.0.0.1:8080/ws/agent`

## Agent 配置

Agent 现支持三层配置来源，优先级如下：

```text
Env > Config File > Default
```

推荐用法：

- 稳定配置放在 `YAML` 配置文件
- 敏感项如 `ONEKEY_AGENT_TOKEN` 优先通过 env 注入
- 临时覆盖项继续直接用 env

### Agent 配置文件

默认会在当前工作目录查找：

- `onekey-agent.yaml`

也可以通过以下环境变量显式指定路径：

- `ONEKEY_AGENT_CONFIG_PATH`

如果设置了 `ONEKEY_AGENT_CONFIG_PATH` 但文件不存在，`agent` 会在启动阶段直接失败。

最小示例：

```yaml
server_url: ws://127.0.0.1:8080/ws/agent
agent_id: agent-local-01
display_name: Local Agent
hostname: local-devbox
root_dirs:
  - /tmp/onekey-demo
heartbeat_secs: 3
reconnect_secs: 2
```

仓库中也提供了一份可直接复制的示例：

- `onekey-agent.example.yaml`

### Agent 环境变量

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `ONEKEY_AGENT_CONFIG_PATH` | 空 | 显式指定 `agent` 配置文件路径 |
| `ONEKEY_AGENT_SERVER_URL` | `ws://127.0.0.1:8080/ws/agent` | Server 的 agent WebSocket 地址 |
| `ONEKEY_AGENT_ID` | `agent-dev-001` | Agent 唯一标识 |
| `ONEKEY_AGENT_TOKEN` | 空 | Agent Bearer token；当 server 配置了 `ONEKEY_AGENT_TOKENS_MAP` 时必须提供 |
| `ONEKEY_AGENT_DISPLAY_NAME` | `Local Agent` | Web 上显示的名称 |
| `ONEKEY_AGENT_HOSTNAME` | 当前系统 `OS` 字符串 | Agent 主机名展示字段 |
| `ONEKEY_AGENT_ROOT_DIRS` | 当前工作目录 | 允许暴露的根目录，多个目录使用英文逗号分隔 |
| `ONEKEY_AGENT_HEARTBEAT_SECS` | `3` | 心跳发送间隔 |
| `ONEKEY_AGENT_RECONNECT_SECS` | `2` | 断线重连间隔 |

说明：

- 未提供配置文件时，`agent` 仍兼容当前纯 env 启动方式。
- `ONEKEY_AGENT_ROOT_DIRS` 很重要，agent 只能访问这些根目录之内的路径。
- 多个根目录示例：
  - `/data,/tmp/demo`
- 如果不配置 `ONEKEY_AGENT_ROOT_DIRS`，默认暴露 agent 进程的当前工作目录。
- 如果 env 与配置文件同时提供同一字段，env 优先。
- 推荐把 `ONEKEY_AGENT_TOKEN` 留在 env 中，而不是写入配置文件。

### Agent 启动示例

最小启动：

```bash
cargo run -p onekey-files-agent
```

使用默认配置文件启动：

```bash
cp onekey-file-agent.example.yaml onekey-agent.yaml
ONEKEY_AGENT_TOKEN=agent-local-01-token \
cargo run -p onekey-files-agent
```

使用显式配置文件路径：

```bash
ONEKEY_AGENT_CONFIG_PATH=/etc/onekey/onekey-agent.yaml \
ONEKEY_AGENT_TOKEN=agent-local-01-token \
cargo run -p onekey-files-agent
```

指定连接地址和暴露目录：

```bash
RUST_LOG=info \
ONEKEY_AGENT_SERVER_URL=ws://127.0.0.1:8080/ws/agent \
ONEKEY_AGENT_ID=agent-local-01 \
ONEKEY_AGENT_TOKEN=agent-local-01-token \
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
ONEKEY_AGENT_TOKEN=agent-local-02-token \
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
ONEKEY_WEB_USERNAME=admin \
ONEKEY_WEB_PASSWORD=change-me \
ONEKEY_JWT_EXPIRES_SECS=3600 \
ONEKEY_AGENT_TOKENS_MAP=agent-local-01:agent-local-01-token \
cargo run -p onekey-files-server
```

### 3. 启动 agent

终端 B：

```bash
RUST_LOG=info \
ONEKEY_AGENT_SERVER_URL=ws://127.0.0.1:8080/ws/agent \
ONEKEY_AGENT_ID=agent-local-01 \
ONEKEY_AGENT_TOKEN=agent-local-01-token \
ONEKEY_AGENT_DISPLAY_NAME="Local Demo Agent" \
ONEKEY_AGENT_ROOT_DIRS=/tmp/onekey-demo \
cargo run -p onekey-files-agent
```

### 4. 打开 Web 页面

浏览器访问：

```text
http://127.0.0.1:8080/
```

如果配置了 `ONEKEY_WEB_USERNAME/ONEKEY_WEB_PASSWORD`，会先看到登录页。

登录成功后你应该能看到：

- agent 列表
- 文件浏览页面
- 上传、下载、`mkdir`、`rename`、`move`、`delete`
- `zip`、`unzip`
- 任务事件列表

## Web 前端开发模式

如果你要单独开发新的 Vue 前端：

终端 A：

```bash
cargo run -p onekey-files-server
```

终端 B：

```bash
cd web-ui
npm install
npm run dev
```

默认情况下，`Vite` 开发服务器运行在：

```text
http://127.0.0.1:5173/
```

并会把 `/api`、`/ws`、`/healthz` 代理到本地 `server`。

如果你使用 `onekey-tasks.yaml` 启动本地联调，`server` 在启动前会自动执行 `build-web`，先生成 `web/dist/`，再构建 Rust workspace。

## 认证流程

### Web 登录

1. 浏览器或脚本调用 `POST /api/auth/login`
2. 请求头使用 `Authorization: Basic base64(username:password)`
3. server 返回 JWT
4. 后续请求统一使用 `Authorization: Bearer <jwt>`
5. 事件 WebSocket 建立后，首帧发送：

```json
{
  "type": "auth",
  "token": "<jwt>"
}
```

### Agent 授权

1. server 通过 `ONEKEY_AGENT_TOKENS_MAP` 维护 `agent_id -> token`
2. agent 通过 `ONEKEY_AGENT_ID` 和 `ONEKEY_AGENT_TOKEN` 启动
3. 注册时 server 校验映射命中后才允许上线

### 认证示例

登录并拿到 JWT：

```bash
curl -X POST http://127.0.0.1:8080/api/auth/login \
  -H "authorization: Basic $(printf 'admin:change-me' | base64)"
```

查询当前用户：

```bash
curl http://127.0.0.1:8080/api/auth/me \
  -H "authorization: Bearer <jwt>"
```

登出：

```bash
curl -X POST http://127.0.0.1:8080/api/auth/logout \
  -H "authorization: Bearer <jwt>"
```

## 常用 API

### 查询在线 agent

```bash
curl http://127.0.0.1:8080/api/agents \
  -H "authorization: Bearer <jwt>"
```

### 列目录

```bash
curl "http://127.0.0.1:8080/api/agents/agent-local-01/files?path=/tmp/onekey-demo" \
  -H "authorization: Bearer <jwt>"
```

### 查询文件元数据

```bash
curl "http://127.0.0.1:8080/api/agents/agent-local-01/file/stat?path=/tmp/onekey-demo/hello.txt" \
  -H "authorization: Bearer <jwt>"
```

### 创建目录

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/mkdir \
  -H "authorization: Bearer <jwt>" \
  -H "content-type: application/json" \
  -d '{"path":"/tmp/onekey-demo/new-dir"}'
```

### 重命名

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/rename \
  -H "authorization: Bearer <jwt>" \
  -H "content-type: application/json" \
  -d '{"path":"/tmp/onekey-demo/hello.txt","new_name":"hello-renamed.txt","overwrite":false}'
```

### 移动

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/move \
  -H "authorization: Bearer <jwt>" \
  -H "content-type: application/json" \
  -d '{"src_path":"/tmp/onekey-demo/hello-renamed.txt","dst_path":"/tmp/onekey-demo/docs/hello-renamed.txt","overwrite":false}'
```

### 删除

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/delete \
  -H "authorization: Bearer <jwt>" \
  -H "content-type: application/json" \
  -d '{"path":"/tmp/onekey-demo/docs/hello-renamed.txt","recursive":false}'
```

### 上传文件

```bash
curl -X POST "http://127.0.0.1:8080/api/agents/agent-local-01/file/upload?path=/tmp/onekey-demo/uploaded.txt" \
  -H "authorization: Bearer <jwt>" \
  --data-binary @./Cargo.toml
```

### 下载文件

```bash
curl "http://127.0.0.1:8080/api/agents/agent-local-01/file/download?path=/tmp/onekey-demo/uploaded.txt" \
  -H "authorization: Bearer <jwt>" \
  -o downloaded.txt
```

### 下载为 Zip

用于“目录 / 多选内容导出下载”场景。

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/download-zip \
  -H "authorization: Bearer <jwt>" \
  -H "content-type: application/json" \
  -d '{"source_paths":["/tmp/onekey-demo/docs","/tmp/onekey-demo/uploaded.txt"],"download_name":"selected-items.zip"}' \
  -o selected-items.zip
```

### 压缩

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/zip \
  -H "authorization: Bearer <jwt>" \
  -H "content-type: application/json" \
  -d '{"task_id":"","source_paths":["/tmp/onekey-demo/docs"],"target_path":"/tmp/onekey-demo/archive.zip","overwrite":true}'
```

### 解压

```bash
curl -X POST http://127.0.0.1:8080/api/agents/agent-local-01/file/unzip \
  -H "authorization: Bearer <jwt>" \
  -H "content-type: application/json" \
  -d '{"task_id":"","archive_path":"/tmp/onekey-demo/archive.zip","target_dir":"/tmp/onekey-demo/unzipped","overwrite":true}'
```

### 查看任务状态

```bash
curl http://127.0.0.1:8080/api/tasks \
  -H "authorization: Bearer <jwt>"
curl http://127.0.0.1:8080/api/tasks/<task_id> \
  -H "authorization: Bearer <jwt>"
```

## 日志

server 和 agent 都使用 `tracing`，并支持统一日志格式切换。

推荐的最小配置：

```bash
RUST_LOG=info
```

如果要看更细粒度日志，可以用：

```bash
RUST_LOG=debug
```

如果要切换成 JSON 日志输出，可以增加：

```bash
ONEKEY_LOG_FORMAT=json
```

可选值：

- `text`
- `json`

当前默认值是 `text`。

### 推荐调试组合

本地终端排障：

```bash
RUST_LOG=info
ONEKEY_LOG_FORMAT=text
```

更细粒度排障：

```bash
RUST_LOG=debug
ONEKEY_LOG_FORMAT=text
```

日志采集或结构化输出：

```bash
RUST_LOG=info
ONEKEY_LOG_FORMAT=json
```

### 当前日志覆盖范围

当前已经覆盖：

- agent 启动、连接、注册、重连
- agent 文件操作开始/完成/失败
- agent 上传下载、hash、zip、unzip 任务日志
- server 启动、Web 鉴权、agent 接入、事件通道鉴权
- server 关键 API 请求、任务播种、任务状态更新、请求转发

### 敏感信息约束

默认日志不会输出：

- Web 密码
- JWT 原文
- agent token 原文
- `ONEKEY_AGENT_TOKENS_MAP`
- 文件内容和传输 chunk 内容

### 最小验证步骤

如果要人工确认日志工作正常，可以按下面步骤验证：

1. 用 `RUST_LOG=info ONEKEY_LOG_FORMAT=text` 启动 server 和 agent
2. 在 Web 中执行 `mkdir`、`rename`、`download`、`upload`
3. 观察 agent 终端是否出现 `started/completed/failed` 风格日志
4. 观察 server 终端是否能串联看到：
   - `api.request`
   - `agent.request`
   - `task.seeded`
   - `task.status`
5. 切到 `ONEKEY_LOG_FORMAT=json` 重启，再确认输出为 JSON 行

## 当前限制

- 不支持断点续传
- `zip/unzip` 仅支持 `zip`
- `download-zip` 当前要求所有 `source_paths` 在同一个 agent 上
- `Download as Zip` 与 `Zip` 是两种不同语义：
  - `Download as Zip`：动态打包后直接下载
  - `Zip`：在 agent 上生成一个真实 zip 文件
- Web 页面是基础管理界面，不是完整产品 UI
- 任务状态目前以最小实现为主
- Web 登录目前是单用户模型
- 用户名密码与 agent token 当前仍通过 env 输入
- server 重启会导致所有 JWT 失效，这是当前设计的一部分

## 设计与任务文档

- 设计规划：[docs_design/README.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/README.md)
- 开发任务：[docs_dev/README.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_dev/README.md)
