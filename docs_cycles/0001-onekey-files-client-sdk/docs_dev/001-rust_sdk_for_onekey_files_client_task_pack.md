# Rust Client SDK 开发执行说明

## 状态

- [ ] 未开始
- 计划依据:
  - `docs_plan/001-rust_sdk_for_onekey_files_client_plan.md`
  - `docs_design/001-rust_sdk_for_onekey_files_client_design.md`

## 目标

新增 `onekey-files-sdk` Rust crate，使外部 Rust 程序可以通过 SDK 访问 `onekey-files-server`，完成与当前 Web UI 等价的核心逻辑操作。

SDK 本轮只做逻辑层，不包含任何 UI、页面状态或组件设计。

## 前置依赖

- 当前 server HTTP API 已稳定暴露：
  - `/api/auth/*`
  - `/api/agents`
  - `/api/v1/agents`
  - `/api/v1/roots`
  - `/api/tasks`
  - `/api/files/search`
  - `/api/agents/{agent_id}/file/*`
  - `/api/ws/events`
- `onekey-files-common` 已提供主要协议模型。
- `web-ui/src/api/*` 与 `web-ui/src/lib/virtual-path.ts` 可作为行为对齐参考。

## 交付物

- 新增 crate：`crates/sdk`
- 更新 workspace：根 `Cargo.toml`
- SDK 模块：
  - `client`
  - `config`
  - `error`
  - `http`
  - `auth`
  - `resources`
  - `files`
  - `tasks`
  - `virtual_path`
  - `virtual_fs`
  - `events`
  - `prelude`
- 单元测试与必要集成测试。
- SDK 使用示例或 README 片段。
- issue 阶段 code-review 记录。

## 建议改动文件

- 新增：`crates/sdk/Cargo.toml`
- 新增：`crates/sdk/src/lib.rs`
- 新增：`crates/sdk/src/client.rs`
- 新增：`crates/sdk/src/config.rs`
- 新增：`crates/sdk/src/error.rs`
- 新增：`crates/sdk/src/http.rs`
- 新增：`crates/sdk/src/auth.rs`
- 新增：`crates/sdk/src/resources.rs`
- 新增：`crates/sdk/src/files.rs`
- 新增：`crates/sdk/src/tasks.rs`
- 新增：`crates/sdk/src/virtual_path.rs`
- 新增：`crates/sdk/src/virtual_fs.rs`
- 新增：`crates/sdk/src/events.rs`
- 新增：`crates/sdk/src/prelude.rs`
- 修改：`Cargo.toml`
- 可选新增：`crates/sdk/README.md`
- 可选新增：`crates/sdk/examples/basic.rs`

## 任务包 A：SDK crate 骨架

1. 在 workspace 中加入 `crates/sdk`。
2. 定义 crate 名称 `onekey-files-sdk`。
3. 建立 `lib.rs` 与模块声明。
4. 在 `prelude` 中 re-export 常用 client、error、模型类型。
5. 实现 `ClientConfig`、`OnekeyFilesClientBuilder`、`OnekeyFilesClient`。

## 任务包 B：错误模型与 HTTP 管道

1. 定义 `SdkError` 与 `SdkResult<T>`。
2. 实现 base URL 规范化与相对 API path 拼接。
3. 实现 JSON GET/POST helper。
4. 实现 binary response helper。
5. 实现 bearer token 注入。
6. 解析 server JSON `ApiError` 并保留原始错误。

## 任务包 C：低层 REST API

1. 实现 `auth`：
   - `login`
   - `current_user`
   - `logout`
   - `app_config`
2. 实现 `resources`：
   - `list_agents`
   - `list_roots`
   - `get_root`
3. 实现 `files`：
   - list/stat/search/read content
   - mkdir/rename/move/delete
   - hash/zip/unzip
   - upload/download/download zip
4. 实现 `tasks`：
   - `list_tasks`
   - `get_task`
   - `wait_task`

## 任务包 D：虚拟路径与高层 Virtual FS

1. 将 `web-ui/src/lib/virtual-path.ts` 的路径规则迁移为 Rust 实现。
2. 为 `virtual_path` 增加单元测试，覆盖：
   - `/agents`
   - `/agents/{agent_id}`
   - `/agents/{agent_id}/{root_alias}`
   - 子路径
   - 反斜杠归一化
   - parent 计算
3. 实现 `ResourceCache` 或等价资源解析器。
4. 实现 `VirtualPathLocation`、`VirtualFileEntry`、`VirtualFileListResponse`。
5. 实现 virtual fs 高层操作。
6. 跨 agent `move_virtual_path` 应降级为 `copy_virtual_paths`，与 Web UI 当前行为一致。

## 任务包 E：事件客户端

1. 实现 `/api/ws/events` URL 构造：
   - `http` -> `ws`
   - `https` -> `wss`
2. 建立 WebSocket 连接。
3. 若存在 bearer token，发送 auth 首帧。
4. 解析已知事件类型。
5. 未知事件保留为 raw event。
6. 提供 `Stream<Item = SdkResult<ServerEvent>>` 风格接口。
7. 增加自动重连配置，但鉴权失败必须显式返回错误。

## 任务包 F：示例与文档

1. 提供最小示例：
   - 创建 client
   - 登录
   - 列出 agents
   - 列出虚拟目录
2. 提供文件操作示例：
   - 上传
   - 下载
   - 创建目录
   - 删除
3. 提供事件订阅示例：
   - 订阅 task status
   - 打印 transfer progress

## 验证步骤

### 静态编译

```bash
cargo check -p onekey-files-sdk
```

### SDK 单元测试

```bash
cargo test -p onekey-files-sdk
```

### Workspace 回归

```bash
cargo test --workspace
```

### 行为验证

在本地启动 server 与至少一个 agent 后，使用 SDK 示例验证：

1. 登录或匿名访问。
2. 列出 agent 与 roots。
3. 列出 `/agents/{agent_id}/{root_alias}`。
4. 创建目录、重命名、删除。
5. 上传小文件并下载校验内容。
6. 发起 hash 或 zip 任务并查询 task 状态。
7. 建立事件连接并收到 task/transfer 事件。

## 回归检查

- `crates/common` 的协议模型没有被 SDK 重复复制。
- server 路由没有为了 SDK 引入破坏性改动。
- `web-ui` 仍可正常编译和测试。
- SDK 高层 virtual path 行为与 Web UI 现有规则一致。
- 上传请求仍使用 `X-File-Name` 传递文件名。
- 下载响应不强制一次性加载大文件到内存。
- 401/403 等鉴权错误不会被 SDK 静默吞掉。
- 事件连接鉴权失败不会被自动重连循环掩盖。

## issue 阶段要求

代码实现后默认执行一次静态 code-review，并将发现的问题写入 `docs_issue/`。

建议 issue 文档命名：

```text
docs_issue/001-rust_sdk_for_onekey_files_client_review.md
```

审查重点：

- API 语义是否与 Web UI/server 保持一致。
- 错误处理是否保留 server 原始 `ApiError`。
- virtual path 是否存在越界、归一化或缓存错位风险。
- 上传/下载是否存在不必要的大文件内存风险。
- 事件客户端是否存在鉴权失败重连死循环。
