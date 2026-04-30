# 文件 Hash 异步任务化设计

## 背景

当前文件 hash 计算采用同步请求链路：

- `web -> server HTTP /file/hash`
- `server -> agent file.hash.request`
- `agent` 直接读取文件并返回 `HashResponse`

该模型在小文件下可用，但大文件 hash 计算耗时明显，存在几个问题：

- HTTP 请求会长时间挂起，前端缺少持续反馈。
- `agent` 在请求处理路径中执行长耗时计算，不符合现有异步任务范式。
- `server` 侧虽然已经有 `zip` / `unzip` / 上传下载任务体系，但 hash 未接入，任务面板无法统一展示。

## 目标

- 将文件 hash 计算改为异步任务执行。
- 大文件 hash 计算期间，前端可在任务面板中看到状态。
- 任务完成后，前端能够读取完整 hash 结果并展示 digest。
- 尽量复用现有 `task.status` / `task.error` / `task.seeded` 基础设施。

## 非目标

- 本设计一期不实现 hash 百分比进度。
- 本设计一期不实现任务取消。
- 本设计不扩展新的 hash 算法范围，继续沿用 `md5` / `sha1` / `sha256` / `sha512`。

## 现状问题

当前 `hash` 与 `zip` / `unzip` 的模式不一致：

- `zip` / `unzip` 是“先 accepted，再后台执行，再通过事件回传状态”。
- `hash` 是“请求阻塞直到拿到最终 digest”。

这会带来两类不一致：

- 交互不一致：前端按钮行为和任务面板行为分裂。
- 模型不一致：现有任务只有 `status/path/message`，没有承载“任务产出结果”的通用字段。

## 核心设计

### 1. 将 hash 改为任务接口

`POST /api/agents/:agent_id/file/hash` 改为异步任务启动接口，返回：

- `task_id`
- `status = accepted`

行为与 `zip` / `unzip` 对齐。

请求体建议扩展为包含 `task_id`：

```json
{
  "task_id": "",
  "path": "/data/big.iso",
  "algorithm": "sha256"
}
```

若客户端未传 `task_id`，由 `server` 生成。

### 2. 为任务补充通用结果字段

现有 `TaskStatusPayload` / `TaskSummary` 只能表达：

- `status`
- `path`
- `message`

不足以承载 hash 完成后的结果。建议补充通用字段：

```rust
pub result: Option<serde_json::Value>
```

该字段用于存储任务最终产出，而不是仅服务于 hash。这样后续其他异步任务如果也有结构化结果，可以复用同一模型。

### 3. Hash 完成结果使用结构化载荷

hash 任务完成后，`result` 内保存完整结果：

```json
{
  "path": "/data/big.iso",
  "algorithm": "sha256",
  "digest": "....",
  "size": 123456789
}
```

建议继续复用已有 `HashResponse` 作为该结果结构，避免定义重复模型。

### 4. Agent 侧按后台任务执行

`agent` 收到 `file.hash.request` 后：

1. 先同步返回 accepted。
2. 启动后台任务。
3. 发送 `task.status = running`。
4. 执行 hash 计算。
5. 成功时发送 `task.status = completed`，并携带 `result = HashResponse`。
6. 失败时发送 `task.error`。

### 5. Hash 计算放入阻塞线程池

当前 hash 是 async 文件循环读取，但它本质上是长时间 CPU + IO 混合工作。为了避免占用主异步请求处理链路，建议改为：

- 将 hash 计算逻辑抽成同步函数。
- 使用 `tokio::task::spawn_blocking` 执行。

这样与当前 `zip` / `unzip` 的后台执行策略保持一致。

## 详细改造

### Common

建议修改：

- `HashRequest` 增加 `task_id`
- `TaskStatusPayload` 增加 `result`
- `TaskSummary` 增加 `result`

说明：

- `TaskSummary` 当前已经承担 `/api/tasks` 与 `/api/tasks/:id` 返回模型职责，补 `result` 后，前端可直接通过任务查询读取 hash 结果。
- `task.error` 仍沿用现有错误模型，不需要引入独立结果类型。

### Agent

建议新增 `handle_hash`，模式参考 `handle_zip` / `handle_unzip`：

- 请求受理时返回 `FileOperationResponse { message: "hash task accepted" }`
- 后台执行时发送 `running`
- 完成时发送 `completed + result`

`fs_ops` 建议拆分为两层：

- 校验入口：路径合法性、是否为文件、算法规范化
- 阻塞计算函数：执行真正 hash

这样后台任务既可复用校验逻辑，也能明确区分“快速校验失败”和“长耗时计算”。

### Server

`server` 侧职责：

- 生成或透传 `task_id`
- `seed_task`
- 发送 `file.hash.request`
- 返回 `AcceptedTaskResponse`
- 在收到 `task.status` 时把 `result` 存入任务存储

这样 `GET /api/tasks/:task_id` 就能返回完整 hash 结果。

### Web

前端交互建议改为：

1. 用户点击 `Hash`
2. 选择算法并提交
3. 前端调用 hash 任务接口
4. toast 提示 `Hash task started`
5. 任务进入任务面板
6. 完成后：
   - 任务项显示 `completed`
   - 可从任务数据中读取 `result`
   - 用户点击任务项或自动弹出结果对话框，展示 digest

第一版建议优先做“任务面板可见 + 完成后可查看结果”，不要求自动弹窗必须跨刷新恢复。

## 事件流

### 启动

```text
web -> server: POST /file/hash
server: seed_task(task_id, kind=file.hash.request)
server -> agent: file.hash.request(task_id, path, algorithm)
agent -> server: file.hash.response(accepted)
server -> web: HTTP 200 { task_id, status: accepted }
```

### 执行中

```text
agent -> server: task.status(running)
server -> web: ws task.status(running)
```

### 完成

```text
agent -> server: task.status(completed, result=HashResponse)
server: store_task_status(result)
server -> web: ws task.status(completed, result=HashResponse)
web -> server: GET /api/tasks/:task_id   // 可选
```

### 失败

```text
agent -> server: task.error
server -> web: ws task.error
```

## 接口建议

### HTTP

请求：

`POST /api/agents/:agent_id/file/hash`

响应：

```json
{
  "task_id": "uuid",
  "status": "accepted"
}
```

### Task Status

完成态示例：

```json
{
  "task_id": "uuid",
  "kind": "file.hash.request",
  "status": "completed",
  "path": "/data/big.iso",
  "message": "hash completed",
  "result": {
    "path": "/data/big.iso",
    "algorithm": "sha256",
    "digest": "....",
    "size": 123456789
  },
  "updated_at": "..."
}
```

## 兼容性建议

有两种可选策略：

### 方案 A：直接替换

- 现有 `/file/hash` 直接切为异步任务接口。
- 前端同步改造。

优点：

- 模型统一，代码更干净。

缺点：

- 会破坏依赖当前同步返回 `HashResponse` 的调用方与测试。

### 方案 B：保留旧接口，新增任务接口

- 保留 `/file/hash`
- 新增 `/file/hash-task`

优点：

- 兼容性更强。

缺点：

- 协议分叉，后续需要维护两套行为。

当前仓库主要调用方就是本项目 Web 前端，因此建议采用方案 A，直接统一。

## 测试建议

至少补充以下验证：

- hash 任务启动后返回 `accepted`
- 任务最终状态为 `completed`
- `result.digest` 正确
- 非文件路径返回失败
- 不支持算法返回失败
- 大文件场景下任务不会阻塞 HTTP 启动请求

e2e 测试建议从“直接断言 `/file/hash` 返回 digest”改为：

1. 发起 hash 任务
2. 轮询 `/api/tasks/:task_id`
3. 断言最终 `status == completed`
4. 断言 `result.digest` 正确

## 风险与取舍

### 任务结果字段膨胀

为 `TaskSummary` 增加 `result` 会让任务列表返回变大，但当前任务规模和结果载荷都较小，可以接受。

### 无进度反馈

hash 一期没有真实百分比进度，只能显示 `accepted/running/completed`。这比当前同步无反馈已经明显更好，也避免把 `transfer.progress` 误用于非传输任务。

### 前端展示策略

如果完成后自动弹出结果，需要处理页面刷新、当前会话状态和重复弹窗问题。第一版建议先保证“任务可见、结果可查”，自动弹窗作为体验增强项。

## 结论

本次改造应以“统一任务模型”为核心，而不是单纯把 hash 放到后台线程。

推荐落地方式：

- hash 接口改为异步任务启动
- 任务状态模型增加通用 `result`
- agent 侧后台执行 hash
- server 存储并分发任务结果
- web 从任务系统展示和读取 hash 结果

这样可以同时解决大文件耗时、前端反馈缺失，以及异步任务模型不统一的问题。
