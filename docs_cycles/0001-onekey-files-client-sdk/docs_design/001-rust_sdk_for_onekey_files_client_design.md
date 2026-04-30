# onekey-files Rust Client SDK 设计

## 1. 设计目标

本设计面向 `onekey-files-sdk`，目标是让 Rust 程序以纯逻辑方式访问 `onekey-files-server`，完成与当前 Web UI 等价的文件管理、资源查询、任务跟踪与事件订阅能力。

SDK 不承担 UI、状态展示、组件交互和页面缓存职责。SDK 的边界是：封装 server HTTP API 与事件 WebSocket，提供稳定、类型化、可组合的 Rust 调用接口。

## 2. 设计边界

### 2.1 SDK 负责

- HTTP 请求构造、鉴权 header 注入、JSON 序列化与反序列化。
- 文件内容上传、下载与 zip 下载的数据流封装。
- `/api/ws/events` 事件连接、鉴权首帧、重连策略与事件解析。
- 复用 `onekey-files-common` 中已有协议模型，减少 server/client 类型漂移。
- 提供高层 virtual path API，屏蔽 `agent_id + real_path` 的调用细节。

### 2.2 SDK 不负责

- Web UI 组件、toast、dialog、表格、树视图、路由状态。
- 本地 agent 启动、agent token 配置或 server 运行生命周期管理。
- server 路由语义重写、协议版本转换和多 server 聚合。
- 强一致缓存、离线同步、文件索引数据库。

## 3. Crate 形态

建议新增 crate：

```text
crates/sdk
```

包名建议：

```text
onekey-files-sdk
```

workspace 依赖建议：

- `onekey-files-common`
- `reqwest`
- `tokio`
- `tokio-tungstenite`
- `futures`
- `serde`
- `serde_json`
- `thiserror`
- `time`
- `bytes`
- `base64`
- `urlencoding`

第一版不建议新增数据库、缓存、重试框架或通用 middleware 框架，避免 SDK 过早复杂化。

## 4. 模块划分

建议模块结构：

```text
src/
  lib.rs
  client.rs
  config.rs
  error.rs
  http.rs
  auth.rs
  resources.rs
  files.rs
  tasks.rs
  virtual_path.rs
  virtual_fs.rs
  events.rs
  prelude.rs
```

### 4.1 `client`

核心类型：

- `OnekeyFilesClient`
- `OnekeyFilesClientBuilder`

职责：

- 持有 `base_url`
- 持有 `reqwest::Client`
- 持有可选 bearer token
- 暴露各业务模块的入口方法

### 4.2 `config`

核心类型：

- `ClientConfig`
- `TimeoutConfig`
- `EventConfig`

职责：

- 收敛 base URL、请求超时、连接超时、事件重连间隔等配置。
- 不读取环境变量，避免 SDK 隐式依赖运行环境。

### 4.3 `error`

核心类型：

- `SdkError`
- `SdkResult<T>`

错误来源：

- server 返回的 `ApiError`
- HTTP 状态码与非 JSON 响应
- 网络错误
- URL 构造错误
- WebSocket 错误
- virtual path 解析错误
- IO 错误（仅文件上传/下载辅助方法需要）

设计原则：

- server 明确返回 `ApiError` 时，保留原始 `ApiError`。
- SDK 本地错误使用独立枚举，不伪装成 server 错误。
- 401/403 不在底层自动吞掉，交给调用方决定是否重新登录。

### 4.4 `http`

内部模块，不作为主要公开 API。

职责：

- 拼接 URL
- 设置 `Authorization: Bearer ...`
- 设置 `Content-Type`
- 处理 query 参数编码
- 统一解析 JSON 与二进制响应

### 4.5 `auth`

公开能力：

- `login(username, password) -> LoginResponse`
- `set_bearer_token(token)`
- `clear_bearer_token()`
- `current_user() -> CurrentUser`
- `logout()`
- `app_config() -> AppConfigResponse`

Basic Auth 只用于登录接口。登录成功后 SDK 保存 bearer token，但也允许调用方手动管理 token。

### 4.6 `resources`

公开能力：

- `list_agents()`
- `list_resource_agents()`
- `list_roots()`
- `get_root(root_id)`

`/api/agents` 与 `/api/v1/agents` 当前语义接近，SDK 中建议优先暴露稳定命名：

- `list_agents()` 默认走 `/api/v1/agents`
- 如需兼容旧接口，再提供 `list_agents_legacy()`

### 4.7 `files`

公开能力：

- `list_files(agent_id, path)`
- `stat_file(agent_id, path)`
- `search_files(agent_id, search)`
- `read_text(agent_id, path)`
- `download_file(agent_id, path)`
- `download_zip(agent_id, request)`
- `upload_bytes(agent_id, path, file_name, bytes)`
- `mkdir(agent_id, request)`
- `rename(agent_id, request)`
- `move_path(agent_id, request)`
- `delete_path(agent_id, request)`
- `hash_file(agent_id, request)`
- `zip_paths(agent_id, request)`
- `unzip_path(agent_id, request)`

命名上避免使用 Rust 关键字 `move` 和 `delete` 作为直接函数名，使用 `move_path`、`delete_path`。

### 4.8 `tasks`

公开能力：

- `list_tasks()`
- `get_task(task_id)`
- `wait_task(task_id, options)`

`wait_task` 属于 SDK 增强能力，不要求 server 新增接口。第一版可通过轮询 `/api/tasks/{task_id}` 实现，后续可与事件流合并优化。

### 4.9 `virtual_path`

对齐 Web UI 当前虚拟路径规则：

```text
/agents
/agents/{agent_id}
/agents/{agent_id}/{root_alias}
/agents/{agent_id}/{root_alias}/sub/path
```

公开能力：

- `normalize_virtual_path(path)`
- `build_agents_home_path()`
- `build_agent_home_path(agent_id)`
- `build_virtual_path(agent_id, root_alias, relative_path)`
- `parse_virtual_navigation_path(path)`
- `parse_virtual_path(path)`
- `virtual_path_parent(path)`
- `append_virtual_path(base_path, child_name)`

SDK 内部必须统一将反斜杠转为 `/`，并过滤空路径片段。第一版保持与 Web UI 行为一致，不在 SDK 内额外解释平台盘符语义。

### 4.10 `virtual_fs`

高层文件系统 API，使用 virtual path 作为主输入。

公开能力：

- `list_virtual_files(virtual_path)`
- `search_virtual_files(virtual_base_path, search)`
- `read_virtual_text(virtual_path)`
- `download_virtual_file(virtual_path)`
- `download_virtual_selection_as_zip(source_virtual_paths, download_name)`
- `mkdir_virtual_path(virtual_path)`
- `rename_virtual_path(virtual_path, new_name)`
- `move_virtual_path(source_virtual_path, target_virtual_path)`
- `delete_virtual_path(virtual_path, recursive)`
- `hash_virtual_path(virtual_path, request)`
- `zip_virtual_paths(source_virtual_paths, target_virtual_path)`
- `unzip_virtual_path(archive_virtual_path, target_virtual_path)`
- `upload_virtual_bytes(target_virtual_path, file_name, bytes)`
- `copy_virtual_paths(source_virtual_paths, target_virtual_path)`

`virtual_fs` 需要维护一个资源解析器：

- 每次操作前实时请求 roots，语义最简单但请求较多。
- 客户端持有 `ResourceCache`，由调用方显式 `refresh_resources()`，性能更好。

第一版建议采用显式 `refresh_resources()` + 缺失时自动加载的折中策略。

## 5. Client API 形态

建议外部使用方式：

```rust
use onekey_files_sdk::prelude::*;

let client = OnekeyFilesClient::builder("http://127.0.0.1:8080")
    .request_timeout(std::time::Duration::from_secs(30))
    .build()?;

let login = client.login("admin", "password").await?;
client.set_bearer_token(login.token);

let agents = client.list_agents().await?;
let files = client.list_virtual_files("/agents/office/desktop").await?;
```

设计原则：

- `OnekeyFilesClient` 本身可 `Clone`，内部共享 `reqwest::Client` 与 token 状态。
- 低层 API 与高层 API 都挂在同一个 client 上，避免使用方理解多个 client。
- 对大文件下载提供 stream 型返回，不强迫一次性读入内存。

## 6. 数据模型设计

优先从 `onekey-files-common` re-export：

- `ApiError`
- `ErrorCode`
- `AgentNode`
- `ManagedRoot`
- `FileEntry`
- `FileListResponse`
- `FileStatResponse`
- `FileSearchRequest`
- `FileSearchResponse`
- `MkdirRequest`
- `RenameRequest`
- `MoveRequest`
- `DeleteRequest`
- `HashRequest`
- `ZipRequest`
- `UnzipRequest`
- `TaskSummary`
- `TaskStatusPayload`
- `TransferProgressPayload`
- `LoginResponse`
- `CurrentUser`
- `AppConfigResponse`

SDK 自有模型：

- `SdkError`
- `ClientConfig`
- `ParsedVirtualPath`
- `ParsedVirtualNavigationPath`
- `VirtualPathLocation`
- `VirtualFileEntry`
- `VirtualFileListResponse`
- `VirtualFileSearchResponse`
- `WaitTaskOptions`
- `EventClientOptions`
- `KnownServerEvent`

原则：

- 协议 payload 尽量不复制定义。
- SDK 组合模型可新增，但必须清楚区分“server 原始模型”和“SDK 便利模型”。

## 7. 事件模型

事件通道：

```text
GET /api/ws/events
```

连接行为：

1. 建立 WebSocket。
2. 若存在 token，首帧发送：

```json
{"type":"auth","token":"..."}
```

3. 接收 server event。
4. 解析已知事件，未知事件保留为 raw event。

已知事件：

- `agent.status.changed`
- `task.seeded`
- `task.status`
- `task.status.changed`
- `task.error`
- `transfer.progress`

公开接口建议：

- `connect_events() -> EventStream`
- `connect_events_with_options(options) -> EventStream`

`EventStream` 可实现为 `impl Stream<Item = SdkResult<ServerEvent>>`。callback 风格可后续补充，第一版优先 stream，符合 Rust async 生态。

## 8. 上传与下载设计

### 8.1 下载

提供两层 API：

- `download_file(agent_id, path) -> DownloadResponse`
- `download_file_to_path(agent_id, path, local_path)`

`DownloadResponse` 应包含：

- 响应 header
- 文件名（从 `Content-Disposition` 推导，推导失败时回退 path 文件名）
- byte stream

### 8.2 上传

第一版提供：

- `upload_bytes(agent_id, path, file_name, bytes)`
- `upload_file_path(agent_id, path, local_path)`

请求头对齐 Web UI：

- `Content-Type`
- `X-File-Name`

后续如需更强大文件能力，再设计 streaming upload，避免第一版引入额外复杂依赖。

## 9. 鉴权与会话

SDK 支持三种使用方式：

1. 无认证 server：直接调用业务 API。
2. SDK 登录：调用 `login` 后由 SDK 保存 token。
3. 外部 token：调用方通过 `set_bearer_token` 注入 token。

不建议 SDK 自动持久化 token。原因：

- SDK 不应假定运行环境有安全的本地存储。
- CLI、服务端程序、桌面程序的 token 存储策略不同。

## 10. 兼容性策略

- 第一版 SDK 只承诺兼容当前 workspace 内 server API。
- SDK 与 server 版本建议同仓库同版本发布。
- 未来如果需要独立发布，需引入 API version check 或 capability discovery。

## 11. 验收标准

- 可以通过 SDK 完成登录、列 agent、列 roots、列虚拟目录。
- 可以通过 SDK 完成创建目录、重命名、移动、删除、上传、下载。
- 可以通过 SDK 发起 hash、zip、unzip、copy，并查询 task。
- 可以通过 SDK 订阅事件并接收任务状态与传输进度。
- SDK 不暴露任何 UI 概念。
- 与 `onekey-files-common` 类型复用清晰，无重复协议模型堆积。

## 12. 风险与权衡

- `virtual_fs` 引入资源缓存后，可能出现 root 变更后的短暂过期视图；通过显式 `refresh_resources()` 解决。
- 高层 API 会让调用方更易用，但也可能掩盖 server 真实错误；因此错误中必须保留原始 `ApiError`。
- 事件流自动重连有价值，但第一版不应默默丢失鉴权失败；鉴权失败应返回明确错误。
- 上传/下载 stream 能力很重要，但第一版应先完成可靠 API，再逐步优化大文件内存占用。
