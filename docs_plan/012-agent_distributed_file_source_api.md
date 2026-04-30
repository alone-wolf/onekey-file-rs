# Agent Distributed File Source API 草案

## 1. 文档定位

本文件定义 `agent-distributed-file-source` 目标架构的 API 草案。

它服务于：

- 全局服务端接口设计
- agent 与 server 间协议设计
- Web UI / 桌面端调用模型
- 从现有 `agent + path` 模式迁移到 `virtual_path` 模式的兼容方案

本文件是**目标 API 设计文档**，不是纯粹的迁移操作说明。

## 2. API 设计原则

### 2.1 对外优先使用虚拟路径

新的用户态 API 应优先接受：

- `virtual_path`
- `root_id`
- `task_id`

而不是直接接受底层真实路径。

### 2.2 控制面与数据面分离

- 控制面 API：资源、元数据、权限、任务
- 数据面 API：内容读写、上传下载、传输会话

### 2.3 兼容现有接口

短期内允许保留：

- `/api/agents/{agentId}/files?path=...`

但新接口应逐步演进到：

- `/api/fs/list?virtual_path=...`

### 2.4 明确同步与异步边界

小型元数据操作可同步返回；
大文件与跨 agent 操作应任务化。

## 3. API 版本建议

建议引入版本前缀：

- `/api/v1/...`

迁移策略：

- 旧接口继续保留一个过渡周期
- 新 UI 优先调用新接口
- 兼容层在 server 端做路径解译与回填

## 4. 资源视角

建议把 API 分成以下模块：

- `auth`
- `agents`
- `roots`
- `fs`
- `tasks`
- `transfers`
- `search`
- `audit`

## 5. Agent 相关 API

### 5.1 UI 查询 agent 列表

`GET /api/v1/agents`

返回示例：

```json
{
  "items": [
    {
      "agent_id": "office-pc",
      "display_name": "Office PC",
      "hostname": "office-pc",
      "os_type": "windows",
      "arch": "x86_64",
      "agent_version": "0.2.0",
      "status": "online",
      "last_seen_at": "2026-04-03T12:00:00Z",
      "capabilities": ["list", "read", "download", "upload"]
    }
  ]
}
```

### 5.2 Agent 注册

`POST /api/v1/agents/register`

用途：

- agent 首次接入
- 或启动时重新声明自身信息

请求建议字段：

- `agent_id`
- `display_name`
- `hostname`
- `os_type`
- `arch`
- `agent_version`
- `capabilities`
- `managed_roots`
- `max_concurrent_tasks`

### 5.3 Agent 心跳

`POST /api/v1/agents/{agent_id}/heartbeat`

请求建议字段：

- `reported_at`
- `status`
- `active_task_count`
- `disk_status`
- `last_error`

## 6. Managed Root 相关 API

### 6.1 查询可见 roots

`GET /api/v1/roots`

可选查询参数：

- `agent_id`
- `visible_only=true`

返回应包含：

- `root_id`
- `agent_id`
- `alias`
- `display_name`
- `virtual_path_prefix`
- `readonly`
- `visible`
- `capabilities`

### 6.2 查询 root 详情

`GET /api/v1/roots/{root_id}`

### 6.3 创建或绑定 root

`POST /api/v1/roots`

用途：

- 把 agent 的某个真实目录注册为受管 root

请求建议字段：

- `agent_id`
- `alias`
- `display_name`
- `real_path`
- `readonly`
- `visible`
- `allow_indexing`

### 6.4 更新 root 配置

`PATCH /api/v1/roots/{root_id}`

可更新字段：

- `display_name`
- `alias`
- `readonly`
- `visible`
- `allow_indexing`
- `allow_cross_agent_write`
- `sort_order`

## 7. 统一文件系统 API

### 7.1 列目录

`GET /api/v1/fs/list`

查询参数：

- `virtual_path`
- `include_hidden`
- `sort_by`
- `sort_order`

返回建议：

```json
{
  "path": "/agents/office-pc/desktop",
  "parent_path": "/agents/office-pc",
  "root_id": "root-desktop",
  "entries": [
    {
      "virtual_path": "/agents/office-pc/desktop/demo.txt",
      "name": "demo.txt",
      "entry_type": "file",
      "size": 1024,
      "modified_at": "2026-04-03T12:00:00Z",
      "readonly": false,
      "hidden": false,
      "mime_type": "text/plain"
    }
  ]
}
```

### 7.2 获取文件或目录详情

`GET /api/v1/fs/stat`

查询参数：

- `virtual_path`

### 7.3 读取文本内容

`GET /api/v1/fs/content`

查询参数：

- `virtual_path`
- `encoding`

适用：

- 小型文本文件
- 配置文件预览

### 7.4 获取二进制内容

`GET /api/v1/fs/blob`

查询参数：

- `virtual_path`

### 7.5 创建目录

`POST /api/v1/fs/mkdir`

请求：

```json
{
  "virtual_path": "/agents/office-pc/desktop/new-folder"
}
```

### 7.6 重命名

`POST /api/v1/fs/rename`

请求：

```json
{
  "virtual_path": "/agents/office-pc/desktop/a.txt",
  "new_name": "b.txt",
  "overwrite": false
}
```

### 7.7 同 root 内移动

`POST /api/v1/fs/move`

请求：

```json
{
  "source_virtual_path": "/agents/office-pc/desktop/a.txt",
  "target_virtual_path": "/agents/office-pc/desktop/archive/a.txt",
  "overwrite": false
}
```

### 7.8 删除

`POST /api/v1/fs/delete`

请求：

```json
{
  "virtual_path": "/agents/office-pc/desktop/old",
  "recursive": true
}
```

### 7.9 哈希计算

`POST /api/v1/fs/hash`

请求：

```json
{
  "virtual_path": "/agents/office-pc/desktop/demo.iso",
  "algorithm": "sha256"
}
```

返回：

- 小文件可直接同步返回
- 大文件建议返回 `task_id`

### 7.10 压缩

`POST /api/v1/fs/zip`

### 7.11 解压

`POST /api/v1/fs/unzip`

## 8. 跨 Agent 操作 API

### 8.1 跨 agent 复制

`POST /api/v1/fs/copy`

请求：

```json
{
  "source_virtual_paths": [
    "/agents/office-pc/desktop/demo.txt"
  ],
  "target_virtual_path": "/agents/home-nas/share/inbox",
  "overwrite": false,
  "conflict_policy": "rename"
}
```

说明：

- 如果源和目标属于不同 agent，应自动任务化
- 返回 `task_id`

### 8.2 跨 agent 移动

`POST /api/v1/fs/relocate`

说明：

- 同 agent 内可优化为本地 move
- 跨 agent 时语义上等于 copy + source delete

### 8.3 传输策略

后续可选请求字段：

- `transfer_mode`: `server_relay` / `agent_to_agent` / `auto`

## 9. 上传下载 API

### 9.1 下载准备

`POST /api/v1/transfers/download-sessions`

请求：

```json
{
  "virtual_path": "/agents/office-pc/desktop/demo.zip"
}
```

返回：

- `transfer_id`
- `task_id`
- `file_name`
- `size`
- `download_url`

### 9.2 上传准备

`POST /api/v1/transfers/upload-sessions`

请求：

```json
{
  "target_virtual_path": "/agents/office-pc/desktop/uploads",
  "file_name": "demo.zip",
  "size": 1000000
}
```

返回：

- `transfer_id`
- `task_id`
- `upload_url`
- `chunking_strategy`

### 9.3 传输进度查询

`GET /api/v1/transfers/{transfer_id}`

## 10. 任务 API

### 10.1 查询任务列表

`GET /api/v1/tasks`

查询参数：

- `status`
- `task_type`
- `agent_id`
- `created_by`

### 10.2 查询任务详情

`GET /api/v1/tasks/{task_id}`

### 10.3 取消任务

`POST /api/v1/tasks/{task_id}/cancel`

### 10.4 重试任务

`POST /api/v1/tasks/{task_id}/retry`

## 11. 搜索 API

### 11.1 全局搜索

`GET /api/v1/search/files`

查询参数：

- `q`
- `agent_id`
- `root_id`
- `entry_type`
- `limit`

### 11.2 按路径前缀搜索

`GET /api/v1/search/files/by-prefix`

## 12. 审计 API

### 12.1 查询审计记录

`GET /api/v1/audit`

查询参数：

- `actor_id`
- `action`
- `agent_id`
- `root_id`
- `path_prefix`

## 13. 事件与订阅 API

### 13.1 WebSocket 事件

建议继续保留现有事件通道，但事件负载应逐步升级为新模型。

建议事件类型：

- `agent.status.changed`
- `root.updated`
- `task.accepted`
- `task.status.changed`
- `transfer.progress`
- `fs.entry.changed`
- `fs.directory.invalidated`

### 13.2 事件载荷建议

所有事件建议包含：

- `kind`
- `event_id`
- `emitted_at`
- `payload`

## 14. 兼容现有接口的迁移方案

### 14.1 现有接口现状

当前接口主要以：

- `agent_id`
- `path`

作为访问上下文。

### 14.2 兼容策略

建议分三层兼容：

1. **服务端兼容层**
   - 新接口接收 `virtual_path`
   - 旧接口仍接收 `agent_id + path`
   - 内部统一映射到 `ManagedRoot + VirtualPath`

2. **前端兼容层**
   - 新状态优先存 `virtual_path`
   - 老组件仍可临时消费 `agent_id + path`

3. **数据兼容层**
   - 旧的 `root_dirs` 自动包装成临时 `ManagedRoot`

### 14.3 不建议长期保留的形态

不建议长期让两套模型并存：

- 页面路由用 `virtual_path`
- 操作请求仍靠 `agent + real path`

这种状态会导致复杂度持续上升。

## 15. 错误模型建议

建议统一错误对象：

```json
{
  "code": "PERMISSION_DENIED",
  "message": "Write access denied for this root",
  "request_id": "req_xxx",
  "task_id": "task_xxx",
  "details": {
    "virtual_path": "/agents/office-pc/desktop/demo.txt"
  }
}
```

建议错误码补充：

- `ROOT_NOT_FOUND`
- `VIRTUAL_PATH_INVALID`
- `VIRTUAL_PATH_OUT_OF_SCOPE`
- `CAPABILITY_NOT_SUPPORTED`
- `TRANSFER_MODE_UNAVAILABLE`
- `AGENT_DEGRADED`

## 16. 安全约束建议

- 所有写操作必须走权限检查
- 所有路径都必须先解析 `VirtualPath`
- 任何内容写入前都要验证 root 边界
- 高风险操作应带审计记录
- 跨 agent 传输应校验源、目标双侧权限

## 17. 推荐的优先实现顺序

建议优先定义并实现：

1. `GET /api/v1/agents`
2. `GET /api/v1/roots`
3. `GET /api/v1/fs/list`
4. `GET /api/v1/fs/stat`
5. `POST /api/v1/fs/mkdir`
6. `POST /api/v1/fs/rename`
7. `POST /api/v1/fs/delete`
8. `POST /api/v1/fs/copy`
9. `GET /api/v1/tasks`
10. `GET /api/v1/tasks/{task_id}`

## 18. 下一步建议

基于本 API 草案，接下来建议继续补：

- 请求/响应 schema 草案
- 权限校验中间层设计
- Web UI 状态迁移方案
