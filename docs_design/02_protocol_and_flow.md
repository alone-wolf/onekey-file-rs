# 协议与交互流程设计

## 1. 通信模型建议

一期建议采用两类通信通道：

### 1.1 Agent <-> Server

- 长连接协议：`WebSocket`
- 作用：
  - agent 注册
  - 心跳保活
  - 控制指令下发
  - 异步结果回传
  - 文件数据块上传/下载

### 1.2 Web Client <-> Server

- `HTTP API`
  - 列目录
  - 创建目录
  - 移动
  - 删除
  - 重命名
  - 压缩
  - 解压
  - 发起上传
  - 发起下载
- `WebSocket`
  - agent 在线状态变更
  - 任务状态更新
  - 传输进度推送

这种拆分比“浏览器和 server 全部走 WebSocket”更稳妥，原因是：

- 浏览器下载上传天然适合 HTTP 流。
- 接口语义更直观。
- 调试成本更低。
- 后续做鉴权、限流、代理兼容性更容易。

## 2. 消息封包格式

一期建议统一使用 JSON 消息信封。

```json
{
  "version": "v1",
  "message_id": "uuid",
  "request_id": "uuid-or-null",
  "source": "agent|server|client",
  "target": "agent|server|client",
  "kind": "agent.register",
  "payload": {}
}
```

字段建议：

- `version`
  - 协议版本，便于未来升级。
- `message_id`
  - 当前消息唯一 ID。
- `request_id`
  - 如果是响应消息，用于关联原请求。
- `kind`
  - 消息类型。
- `payload`
  - 业务内容。

## 3. 消息类型建议

### 3.1 连接与保活

- `agent.register`
- `server.register_ack`
- `agent.heartbeat`
- `server.heartbeat_ack`
- `server.disconnect_notice`

### 3.2 文件浏览

- `file.list.request`
- `file.list.response`
- `file.stat.request`
- `file.stat.response`

### 3.3 文件操作

- `file.mkdir.request`
- `file.mkdir.response`
- `file.move.request`
- `file.move.response`
- `file.rename.request`
- `file.rename.response`
- `file.delete.request`
- `file.delete.response`
- `file.zip.request`
- `file.zip.response`
- `file.unzip.request`
- `file.unzip.response`

### 3.4 文件传输

- `transfer.download.start`
- `transfer.download.chunk`
- `transfer.download.end`
- `transfer.upload.start`
- `transfer.upload.chunk`
- `transfer.upload.end`
- `transfer.progress`
- `transfer.cancel`

### 3.5 错误与状态

- `task.error`
- `task.status`
- `agent.status.changed`

## 4. 请求响应模型

协议层建议区分三种消息：

### 4.1 同步型请求

适用于：

- 列目录
- 文件元数据查询
- 创建目录
- 移动
- 删除
- 重命名

如果 `zip` / `unzip` 目标数据规模很小，也可以走同步型请求；但从一期实现一致性考虑，仍更建议按异步任务处理。

模型：

1. Server 发送 request。
2. Agent 在短时间内返回 response。
3. 通过 `request_id` 关联。

### 4.2 异步任务型请求

适用于：

- 上传
- 下载
- 长时间目录扫描
- 压缩
- 解压

模型：

1. Server 创建 `task_id`。
2. Agent 先返回 `accepted`。
3. 后续通过 `task.status` 和 `transfer.progress` 推送进度。
4. 最终返回完成或失败。

### 4.3 流式数据消息

适用于：

- 文件上传数据块
- 文件下载数据块

建议字段：

```json
{
  "transfer_id": "uuid",
  "seq": 1,
  "eof": false,
  "data": "base64-or-binary-frame"
}
```

如果后续确认需要更高效率，可以切换到 WebSocket 二进制帧承载 chunk，控制消息仍保留 JSON。

## 5. 典型流程

## 5.1 Agent 注册

```text
Agent -> Server: agent.register
Server -> Agent: server.register_ack
Agent -> Server: agent.heartbeat
```

`register` payload 建议包含：

```json
{
  "agent_id": "agent-dev-001",
  "hostname": "host-a",
  "os": "macos",
  "arch": "aarch64",
  "version": "0.1.0",
  "capabilities": ["list_dir", "upload", "download", "rename", "move", "delete", "mkdir", "zip", "unzip"]
}
```

## 5.2 列目录

```text
Web -> Server: GET /api/agents/:id/files?path=/tmp
Server -> Agent: file.list.request
Agent -> Server: file.list.response
Server -> Web: JSON file entries
```

返回体建议包含：

- 当前路径
- 父路径
- 文件条目数组
- agent 时间戳

## 5.3 下载文件

```text
Web -> Server: GET /api/agents/:id/download?path=/a/b.txt
Server -> Agent: transfer.download.start
Agent -> Server: transfer.download.chunk ...
Agent -> Server: transfer.download.end
Server -> Web: HTTP streaming response
```

注意点：

- Server 必须边收边写，不能整文件缓存。
- 下载失败时要尽早中断 HTTP 响应。
- 需要处理浏览器取消下载的反向取消信号。

## 5.4 上传文件

```text
Web -> Server: POST /api/agents/:id/upload?path=/a/b.txt
Server -> Agent: transfer.upload.start
Web -> Server: HTTP request body stream
Server -> Agent: transfer.upload.chunk ...
Server -> Agent: transfer.upload.end
Agent -> Server: task.status completed/failed
Server -> Web: final result
```

注意点：

- Agent 在 `start` 阶段先校验目标路径是否可写。
- Server 侧若浏览器上传中断，需要立即通知 agent 取消。
- Agent 对未完成文件建议写临时文件，完成后再原子替换。

## 5.5 移动文件或目录

```text
Web -> Server: POST /api/agents/:id/file/move
Server -> Agent: file.move.request
Agent -> Server: file.move.response
Server -> Web: JSON result
```

请求体建议包含：

```json
{
  "src_path": "/a/source.txt",
  "dst_path": "/b/source.txt",
  "overwrite": false
}
```

注意点：

- `move` 与 `rename` 语义需要区分：
  - `rename` 更偏向同目录内名称修改。
  - `move` 允许跨目录移动。
- 若跨文件系统导致原子重命名失败，agent 可以退化为“复制后删除”，但要在实现中明确该行为。
- 目录移动需要防止把目录移动到自己的子目录中。

## 5.6 压缩文件或目录

```text
Web -> Server: POST /api/agents/:id/file/zip
Server -> Agent: file.zip.request
Agent -> Server: task.status accepted/running
Agent -> Server: transfer.progress ...
Agent -> Server: file.zip.response or task.error
Server -> Web: JSON result + event updates
```

请求体建议包含：

```json
{
  "source_paths": ["/a/report", "/a/readme.txt"],
  "target_path": "/a/archive.zip",
  "overwrite": false
}
```

注意点：

- `zip` 应按异步任务处理，因为目录压缩可能持续较久。
- 一期建议只支持生成 `zip` 格式，避免格式过多带来实现复杂度。
- 如果目标文件已存在，应由 `overwrite` 明确控制。
- Agent 应定期回报已处理文件数或已写出字节数，便于前端展示进度。

## 5.7 解压文件

```text
Web -> Server: POST /api/agents/:id/file/unzip
Server -> Agent: file.unzip.request
Agent -> Server: task.status accepted/running
Agent -> Server: transfer.progress ...
Agent -> Server: file.unzip.response or task.error
Server -> Web: JSON result + event updates
```

请求体建议包含：

```json
{
  "archive_path": "/a/archive.zip",
  "target_dir": "/a/output",
  "overwrite": false
}
```

注意点：

- 一期建议只支持解压 `zip`。
- 必须防止压缩包中的非法路径穿越，例如写出到目标目录之外。
- 解压前应校验目标目录是否存在，不存在时可选择自动创建，但要在协议中明确。

## 6. HTTP API 初稿

一期可以先定义为：

- `GET /api/agents`
  - 获取在线 agent 列表。
- `GET /api/agents/:agent_id/files`
  - 列目录，参数 `path`。
- `GET /api/agents/:agent_id/file/stat`
  - 获取文件元数据。
- `POST /api/agents/:agent_id/file/mkdir`
  - 创建目录。
- `POST /api/agents/:agent_id/file/move`
  - 移动文件或目录。
- `POST /api/agents/:agent_id/file/rename`
  - 重命名。
- `POST /api/agents/:agent_id/file/delete`
  - 删除文件或目录。
- `POST /api/agents/:agent_id/file/zip`
  - 压缩文件或目录。
- `POST /api/agents/:agent_id/file/unzip`
  - 解压 zip 文件。
- `GET /api/agents/:agent_id/file/download`
  - 下载文件。
- `POST /api/agents/:agent_id/file/upload`
  - 上传文件。
- `GET /api/ws/events`
  - Web client 事件订阅。

## 7. 错误模型

一期建议统一错误结构：

```json
{
  "code": "FILE_NOT_FOUND",
  "message": "target file not found",
  "request_id": "uuid",
  "task_id": "uuid-or-null"
}
```

错误码建议至少覆盖：

- `AGENT_OFFLINE`
- `INVALID_PATH`
- `FILE_NOT_FOUND`
- `PERMISSION_DENIED`
- `ALREADY_EXISTS`
- `NOT_A_DIRECTORY`
- `TRANSFER_ABORTED`
- `INTERNAL_ERROR`
- `UNSUPPORTED_OPERATION`

## 8. 超时与重试建议

### 8.1 超时

- 注册超时：5s
- 普通文件操作：10s
- 列目录：15s
- 文件传输：
  - 首包超时：10s
  - 传输空闲超时：30s

### 8.2 重试

- Agent 重连采用指数退避。
- 普通文件操作默认不自动重试，避免重复副作用。
- 下载在连接级失败时可由客户端手动重试。

## 9. 日志与可观测性建议

每一个核心动作都应该带上：

- `agent_id`
- `request_id`
- `task_id`
- `path`
- `operation`
- `elapsed_ms`

关键指标建议包括：

- 在线 agent 数
- 平均列目录耗时
- 活跃传输数
- 上传/下载失败率
- agent 重连次数

## 10. 未来协议演进预留

即便一期不做认证，协议也建议预留以下字段：

- `auth`
- `tenant_id`
- `user_id`
- `trace_id`

这样后续追加认证与多租户时，不需要彻底重写消息结构。
