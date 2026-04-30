# onekey-files Rust Client SDK 规划

## 1. 目标

- 为 `onekey-files` 提供一个纯逻辑层 Rust SDK，使外部程序可完成与当前 `web-ui` 等价的核心操作能力。
- SDK 只提供数据模型、请求编排、事件消费、错误处理与任务协同，不提供任何 UI 组件或 UI 交互层实现。
- SDK 以现有 server API 与事件通道为基准，优先保证能力对齐与调用稳定性。

## 2. 范围界定

### 2.1 本次纳入范围

- 鉴权与会话能力：
  - `login`、`logout`、`auth/me`、`app/config`
  - Bearer Token 注入与过期/未授权处理
- 资源与目录能力：
  - agent 列表、受管 root 列表与详情
  - 文件列表、文件详情、文件内容读取
  - 搜索、创建目录、重命名、移动、删除
- 任务与传输能力：
  - 上传、下载、下载 zip
  - hash、zip、unzip
  - task 列表与 task 查询
- 虚拟路径能力（对齐 `web-ui/src/api/virtual-fs.ts` 的逻辑能力）：
  - virtual path 解析、real path 映射、跨 agent copy
- 事件能力：
  - `/api/ws/events` 鉴权接入
  - `task.*`、`transfer.progress`、`agent.status.changed` 事件消费

### 2.2 明确不纳入范围

- 任何 UI 组件、页面状态管理、样式系统与交互动画。
- agent 侧协议重写或 server API 语义改造。
- 跨版本兼容层（例如同时兼容多个历史 API 版本）。

## 3. 能力映射（Web UI -> SDK）

1. `web-ui/src/api/auth.ts` -> `sdk::auth`
2. `web-ui/src/api/agents.ts`、`resources.ts` -> `sdk::resources`
3. `web-ui/src/api/files.ts` -> `sdk::files`
4. `web-ui/src/api/tasks.ts` -> `sdk::tasks`
5. `web-ui/src/ws/client.ts`、`events.ts` -> `sdk::events`
6. `web-ui/src/api/virtual-fs.ts` + `lib/virtual-path.ts` -> `sdk::virtual_fs`

## 4. 任务拆分与阶段目标

### 阶段 A：SDK 基础骨架

- 目标：
  - 新建独立 crate（建议：`crates/sdk`，包名 `onekey-files-sdk`）。
  - 建立 `Client`、`ClientBuilder`、运行时配置与统一错误类型。
- 产出：
  - 可初始化 SDK 实例并完成基础 HTTP 调用。

### 阶段 B：低层 API 封装

- 目标：
  - 按 server 路由完成 `auth/resources/files/tasks` 端点封装。
  - 引入类型模型（优先复用 `onekey-files-common`）。
- 产出：
  - 一组与 REST API 一一对应的 typed async 方法。

### 阶段 C：高层虚拟文件系统能力

- 目标：
  - 将 virtual path 解析与资源映射下沉到 SDK。
  - 提供与 Web 端等价的“按虚拟路径操作” API。
- 产出：
  - `list_virtual_files`、`move_virtual_path`、`copy_virtual_paths` 等高层能力。

### 阶段 D：事件与任务协同

- 目标：
  - 实现事件 WebSocket 客户端、首帧鉴权、自动重连策略。
  - 统一 task 状态流与 transfer 进度订阅。
- 产出：
  - 面向 SDK 使用方的事件流接口（`Stream`/`callback` 二选一或并存）。

### 阶段 E：稳定性与发布

- 目标：
  - 超时、重试、并发限制、错误码映射、可观测性（tracing）。
  - 文档与示例（CLI 示例或最小集成示例）。
- 产出：
  - 可发布的 `0.x` 版本 SDK 与基本使用文档。

## 5. 依赖关系

- B 依赖 A：先有统一 client 与请求管道，才能封装端点。
- C 依赖 B：virtual fs 依赖 resources/files 的底层 API。
- D 依赖 A、B：事件连接依赖鉴权与配置；任务协同依赖 tasks/files 模块。
- E 依赖 B、C、D：稳定性与发布必须在核心功能闭环后进行。

## 6. 实施顺序

1. 固化本计划文档（当前文档）。
2. 在当前 cycle 的 `docs_design/` 补充 SDK 详细设计文档（模块边界、API 形态、错误模型、事件模型）。
3. 在当前 cycle 的 `docs_dev/` 补充开发执行文档（任务包拆分、联调步骤、验证清单）。
4. 按阶段 A -> B -> C -> D -> E 逐步实现代码。
5. 进入当前 cycle 的 `issue` 阶段，执行静态 code-review，并将问题记录到 `docs_issue/`。

## 7. 验收标准（计划层）

- 计划层验收：
  - 范围边界清晰（含非目标）。
  - 与现有 server/web-ui 能力映射完整且可追溯。
  - 阶段目标可执行、依赖关系明确、顺序可落地。
- 实现层验收（后续阶段）：
  - 能在无 UI 条件下通过 SDK 完成主要文件管理流程。
  - 任务与事件链路可观测，错误语义稳定。

## 8. 风险与约束

- API 演进风险：server 路由或 payload 变化会直接影响 SDK 稳定性。
- 语义漂移风险：若 virtual path 规则在 web-ui 与 SDK 各自演进，可能产生行为差异。
- 使用门槛风险：若只提供低层 API，业务方接入成本偏高；需保留高层封装。

## 9. 里程碑建议

- M1（基础可用）：完成阶段 A+B，可直接调用全部 REST 能力。
- M2（能力对齐）：完成阶段 C+D，具备虚拟路径与事件任务闭环。
- M3（可发布）：完成阶段 E，发布 `0.x` 并提供示例与文档。
