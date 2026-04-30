# Agent Distributed File Source 统一设计文档

## 1. 文档目标

本文档用于将 `docs_plan` 下几份规划草案整合、细化为一份可继续推进实现设计与迁移拆解的统一设计文档。

它服务的工作范围是：

- 将多个 `agent` 视为分布式文件源
- 由 `server` 提供集中式资源管理、权限治理、任务编排与统一命名空间
- 由 Web UI 在一个统一文件树中管理多个 agent 暴露出的文件入口
- 将当前前端从 `agent + path` 浏览模式逐步迁移到 `virtual_path` 统一路径模式

本文档同时覆盖：

- 产品与架构定位
- 领域模型
- 目标 API 形态
- 前端迁移设计
- 分阶段落地计划
- 关键风险与待决策项

## 2. 总体结论与产品定位

### 2.1 总体结论

该规划**可行，且与当前项目已有架构基础匹配度较高**。

当前系统已经具备：

- agent 列表与在线状态模型
- 基于 `agentId + path` 的远程文件访问接口
- 单 agent 下的目录树与文件面板
- 任务面板与事件更新骨架
- `agent + path` 导航状态与 URL 恢复机制

因此下一步不是从零重建，而是把“按 agent 分片浏览”升级为“统一虚拟文件平面管理”。

### 2.2 推荐产品定义

推荐将该方案定义为：

> 一个以 agent 为分布式文件源、以 server 为控制中心、以统一虚拟路径空间为用户界面的集中式文件管理系统。

### 2.3 不推荐的定义

不建议直接把产品定义成“每个 agent 就是一块 Windows 硬盘盘符”。

原因：

- Windows / Linux / macOS 的路径语义、权限模型、大小写规则、符号链接行为并不一致
- 如果把底层真实路径直接暴露为产品模型，后续权限治理、路径重构、跨平台兼容会更难
- 用户体验上可以“像硬盘一样浏览”，但系统抽象上更适合采用“虚拟命名空间 + 受管根目录”

## 3. 设计目标与非目标

### 3.1 设计目标

中期目标建议包括：

- 在同一个左侧树中展示多个 agent 与其可访问 roots
- 基于统一虚拟路径浏览、预览、上传、下载、删除、重命名、移动
- 支持跨 agent 复制/移动，并通过任务系统显示进度、失败原因与重试状态
- 统一显示 agent 在线状态、root 只读状态、节点能力集与错误信息
- 为后续全局搜索、索引、审计、标签、收藏、同步能力预留模型和接口

### 3.2 非目标

第一阶段不建议直接追求：

- 系统级盘符挂载或资源管理器原生虚拟盘
- 强一致的分布式文件系统语义
- 所有跨 agent 传输一开始就做 agent-to-agent 直传
- 复杂全文索引、版本快照、自动双向同步

这些能力可以作为后续扩展方向，但不应阻塞 MVP。

## 4. 总体架构设计

## 4.1 架构分层

建议采用三层架构：

| 层次 | 责任 |
| --- | --- |
| Client/UI | 统一树浏览、路径导航、文件操作入口、任务进度展示、错误反馈 |
| Server | Agent 注册与心跳、统一命名空间、权限校验、任务编排、审计、索引聚合 |
| Agent | 本地文件系统访问、文件元数据采集、文件内容读写、压缩/哈希/传输执行、文件事件监听 |

### 4.2 控制面与数据面分离

必须尽早区分两类职责：

#### 控制面

- agent/root 查询
- 虚拟路径解析
- 权限检查
- 元数据列目录与 stat
- 任务创建、状态查询、取消、重试
- 事件订阅与状态广播

#### 数据面

- 文件内容读取
- 上传/下载
- 跨 agent 数据搬运
- 分片传输、断点续传、传输限速

这样做的原因是：

- 避免大文件内容流量与控制逻辑耦合
- 方便后续从 server relay 演进到 agent-to-agent 直传
- 更容易在权限、审计、调度和传输策略之间建立清晰边界

### 4.3 推荐系统形态

建议目标形态为：

```text
Web UI
  |
  | HTTPS / WebSocket
  v
Server
  |-------------------- Agent A
  |-------------------- Agent B
  |-------------------- Agent C

Server 负责统一资源视图与任务编排；
Agent 负责执行本地文件操作；
Web UI 只面向统一虚拟路径工作。
```

## 5. 统一虚拟命名空间设计

## 5.1 核心原则

对外统一使用 `virtual_path`，不把 agent 本地真实路径直接作为 UI 和公网 API 的主模型。

## 5.2 推荐路径格式

推荐虚拟路径格式：

```text
/agents/{agent_id}/{root_alias}
/agents/{agent_id}/{root_alias}/sub/dir/file.txt
```

示例：

```text
/agents/office-pc/desktop
/agents/home-nas/share/projects/demo.zip
```

## 5.3 路径解析结果

server 解析 `virtual_path` 后，应得到：

| 字段 | 说明 |
| --- | --- |
| `agent_id` | 目标 agent |
| `root_id` | 命中的受管 root |
| `root_alias` | root 别名 |
| `relative_path` | 相对 root 的路径 |
| `real_path` | agent 本地真实路径，仅内部使用 |

## 5.4 路径安全规则

- 外部 API 禁止绕过 `virtual_path` 直接提交任意 `real_path`
- `relative_path` 规范化后不得越出所属 root 边界
- 需要显式处理 `..`、重复分隔符、符号链接逃逸、平台路径分隔符差异
- 所有鉴权与审计记录优先以 `virtual_path` 为准

## 5.5 与当前 `agent + path` 模型的关系

当前前端与 API 主要使用：

- `selectedAgentId`
- `path`

目标模型使用：

- `virtual_path`

迁移期可以建立兼容映射：

```text
selectedAgentId + real/root path  <->  /agents/{agent_id}/{root_alias}/...
```

短期保留兼容层，长期应收敛到单一 `virtual_path` 模型，避免双模型长期并存。

## 6. 领域模型设计

## 6.1 核心实体总览

建议至少定义以下核心实体：

- `Agent`
- `ManagedRoot`
- `VirtualPath`
- `FileEntry`
- `CapabilitySet`
- `PermissionGrant`
- `FileTask`
- `TransferSession`
- `AgentHeartbeat`
- `AuditRecord`
- `IndexRecord`

其中第一阶段最应优先冻结语义的是：

- `Agent`
- `ManagedRoot`
- `VirtualPath`
- `FileTask`

## 6.2 Agent

`Agent` 表示一个分布式文件源节点。

### 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `agent_id` | string | 稳定唯一标识 |
| `display_name` | string | 用户可读名称 |
| `hostname` | string | 主机名 |
| `os_type` | enum | `windows` / `linux` / `macos` / `other` |
| `arch` | string | 架构 |
| `agent_version` | string | agent 版本 |
| `status` | enum | `online` / `offline` / `degraded` |
| `registered_at` | datetime | 首次注册时间 |
| `last_seen_at` | datetime | 最近心跳时间 |
| `capabilities` | string[] | agent 级能力集 |
| `managed_roots` | ManagedRoot[] | 该 agent 暴露的受管 roots |
| `labels` | string[] | 可选标签 |
| `max_concurrent_tasks` | number | 最大并发任务数 |

### 状态语义

- `online`：可正常接收任务与文件请求
- `offline`：不可连接
- `degraded`：在线但部分能力不可用或负载异常

## 6.3 ManagedRoot

`ManagedRoot` 表示 agent 暴露给统一文件空间的一个受管根目录。

### 设计动机

不应让 UI 直接长期依赖 agent 原始 `root_dirs`，因为裸 `root_dirs` 缺少：

- 稳定 ID
- root 别名
- 只读/可见性/索引等治理属性
- 权限绑定入口
- UI 排序、图标、展示名

### 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `root_id` | string | root 稳定标识 |
| `agent_id` | string | 所属 agent |
| `alias` | string | 虚拟路径别名，同 agent 内唯一 |
| `display_name` | string | UI 展示名 |
| `real_path` | string | agent 本地真实路径，仅内部使用 |
| `virtual_path_prefix` | string | 例如 `/agents/office-pc/desktop` |
| `readonly` | boolean | 是否只读 |
| `visible` | boolean | 当前用户是否可见 |
| `allow_indexing` | boolean | 是否允许被索引 |
| `allow_cross_agent_write` | boolean | 是否允许作为跨 agent 写入目标 |
| `sort_order` | number | UI 排序 |
| `icon` | string | UI 图标 |
| `quota_bytes` | number \| null | 可选配额 |
| `used_bytes` | number \| null | 可选已用空间 |

## 6.4 FileEntry

`FileEntry` 是目录列举、文件详情与预览入口的标准文件对象。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `virtual_path` | string | 统一虚拟路径 |
| `name` | string | 文件名 |
| `entry_type` | enum | `file` / `directory` / `symlink` / `other` |
| `size` | number | 文件大小 |
| `modified_at` | datetime \| null | 修改时间 |
| `readonly` | boolean | 是否只读 |
| `hidden` | boolean | 是否隐藏 |
| `mime_type` | string \| null | MIME 类型 |
| `etag` | string \| null | 可选版本标识 |
| `target_virtual_path` | string \| null | 若为软链接时的可选目标 |

## 6.5 CapabilitySet

建议能力集合至少包含：

- `list`
- `stat`
- `read`
- `write`
- `delete`
- `rename`
- `move`
- `upload`
- `download`
- `hash`
- `zip`
- `unzip`
- `watch`
- `preview_text`
- `preview_image`
- `preview_video`
- `preview_pdf`
- `agent_to_agent_transfer`

能力可以分两层：

- `Agent` 级能力：节点总体支持什么
- `ManagedRoot` 级能力：该 root 在权限/策略约束下实际允许什么

UI 不应假设所有 agent/root 都同质，应按 capability 降级展示。

## 6.6 PermissionGrant

`PermissionGrant` 描述某个主体对某个资源范围的授权。

### 建议资源范围

- agent 级
- root 级
- path 前缀级

### 建议动作集

- `view`
- `list`
- `read`
- `upload`
- `write`
- `rename`
- `delete`
- `move`
- `copy`
- `cross_agent_transfer`
- `manage_root`
- `manage_agent`

### 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `grant_id` | string | 授权记录 ID |
| `subject_type` | enum | `user` / `role` / `token` |
| `subject_id` | string | 主体 ID |
| `resource_scope` | enum | `agent` / `root` / `path_prefix` |
| `resource_id` | string | 资源 ID 或路径前缀 |
| `actions` | string[] | 允许动作 |
| `effect` | enum | `allow` / `deny` |
| `created_at` | datetime | 创建时间 |
| `expires_at` | datetime \| null | 可选过期时间 |

## 6.7 FileTask

`FileTask` 是所有异步文件操作的统一任务对象。

### 适用场景

- 大文件上传/下载
- 跨 agent 复制/移动
- 批量删除
- 压缩/解压
- 哈希计算
- 索引刷新

### 建议状态机

```text
accepted -> queued -> running -> completed
                         |-> failed
                         |-> cancelled
                         |-> paused -> running
```

### 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `task_id` | string | 任务 ID |
| `task_type` | string | 任务类型 |
| `status` | enum | `accepted` / `queued` / `running` / `paused` / `completed` / `failed` / `cancelled` |
| `created_by` | string | 发起人 |
| `source_agent_id` | string \| null | 源 agent |
| `target_agent_id` | string \| null | 目标 agent |
| `source_virtual_paths` | string[] | 源路径列表 |
| `target_virtual_path` | string \| null | 目标路径 |
| `bytes_total` | number \| null | 总字节数 |
| `bytes_done` | number | 已完成字节数 |
| `message` | string \| null | 状态说明 |
| `error_code` | string \| null | 错误码 |
| `error_message` | string \| null | 错误详情 |
| `created_at` | datetime | 创建时间 |
| `updated_at` | datetime | 更新时间 |
| `started_at` | datetime \| null | 开始时间 |
| `finished_at` | datetime \| null | 结束时间 |

## 6.8 TransferSession

`TransferSession` 表示一次文件内容传输会话，是 `FileTask` 在数据面上的执行对象。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `transfer_id` | string | 传输会话 ID |
| `task_id` | string | 所属任务 |
| `mode` | enum | `upload` / `download` / `server_relay` / `agent_to_agent` |
| `bytes_total` | number \| null | 总大小 |
| `bytes_done` | number | 已传输大小 |
| `throughput_bps` | number \| null | 实时速率 |
| `checkpoint` | string \| null | 断点续传信息 |
| `status` | enum | 传输状态 |
| `updated_at` | datetime | 更新时间 |

## 6.9 AuditRecord

建议对以下行为记录审计：

- 删除、覆盖、批量移动
- 跨 agent 复制/移动
- root 配置修改
- 权限授权变更
- 登录与 token 使用

建议审计字段：

- `audit_id`
- `actor_type`
- `actor_id`
- `action`
- `target_type`
- `target_id`
- `source_virtual_path`
- `target_virtual_path`
- `result`
- `request_id`
- `task_id`
- `occurred_at`

## 6.10 IndexRecord

如后续引入全局搜索，建议中心侧建立元数据索引对象：

- `virtual_path`
- `agent_id`
- `root_id`
- `name`
- `entry_type`
- `size`
- `modified_at`
- `mime_type`
- `hash`
- `indexed_at`
- `is_stale`

agent 离线时索引可保留，但结果需带 `offline/stale` 标记，避免用户误以为可立即操作。

## 7. 目标 API 设计

## 7.1 API 设计原则

- 面向 UI 的新接口优先接受 `virtual_path`、`root_id`、`task_id`
- 不再把 `real_path` 作为用户态 API 主参数
- 小型元数据查询可同步返回
- 大文件传输、跨 agent 操作、批处理操作优先任务化
- 旧 `/api/agents/{agentId}/...` 接口短期保留兼容，长期收敛到 `/api/v1/...`

## 7.2 API 模块划分

建议目标 API 按以下模块组织：

- `auth`
- `agents`
- `roots`
- `fs`
- `tasks`
- `transfers`
- `search`
- `audit`

## 7.3 Agents API

### 查询 agent 列表

`GET /api/v1/agents`

返回建议：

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

### Agent 注册

`POST /api/v1/agents/register`

建议由 agent 启动时上报：

- `agent_id`
- `display_name`
- `hostname`
- `os_type`
- `arch`
- `agent_version`
- `capabilities`
- `managed_roots`
- `max_concurrent_tasks`

### Agent 心跳

`POST /api/v1/agents/{agent_id}/heartbeat`

建议上报：

- `reported_at`
- `status`
- `active_task_count`
- `disk_status`
- `last_error`

## 7.4 Roots API

### 查询当前用户可见 roots

`GET /api/v1/roots?agent_id=office-pc&visible_only=true`

返回建议包含：

- `root_id`
- `agent_id`
- `alias`
- `display_name`
- `virtual_path_prefix`
- `readonly`
- `visible`
- `capabilities`
- `sort_order`

### 查询 root 详情

`GET /api/v1/roots/{root_id}`

### 创建/绑定 root

`POST /api/v1/roots`

请求示例：

```json
{
  "agent_id": "office-pc",
  "alias": "desktop",
  "display_name": "Desktop",
  "real_path": "C:\\Users\\wolf\\Desktop",
  "readonly": false,
  "visible": true,
  "allow_indexing": true
}
```

### 更新 root 配置

`PATCH /api/v1/roots/{root_id}`

可更新：

- `display_name`
- `alias`
- `readonly`
- `visible`
- `allow_indexing`
- `allow_cross_agent_write`
- `sort_order`

## 7.5 FS API

### 列目录

`GET /api/v1/fs/list?virtual_path=/agents/office-pc/desktop&include_hidden=false`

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

### 获取详情

`GET /api/v1/fs/stat?virtual_path=/agents/office-pc/desktop/demo.txt`

### 读取小型文本内容

`GET /api/v1/fs/content?virtual_path=/agents/office-pc/desktop/demo.txt&encoding=utf-8`

### 读取二进制内容

`GET /api/v1/fs/blob?virtual_path=/agents/office-pc/desktop/demo.png`

### 创建目录

`POST /api/v1/fs/mkdir`

```json
{
  "virtual_path": "/agents/office-pc/desktop/new-folder"
}
```

### 重命名

`POST /api/v1/fs/rename`

```json
{
  "virtual_path": "/agents/office-pc/desktop/a.txt",
  "new_name": "b.txt",
  "overwrite": false
}
```

### 同 root 内移动

`POST /api/v1/fs/move`

```json
{
  "source_virtual_path": "/agents/office-pc/desktop/a.txt",
  "target_virtual_path": "/agents/office-pc/desktop/archive/a.txt",
  "overwrite": false
}
```

### 删除

`POST /api/v1/fs/delete`

```json
{
  "virtual_path": "/agents/office-pc/desktop/old",
  "recursive": true
}
```

### 哈希计算

`POST /api/v1/fs/hash`

```json
{
  "virtual_path": "/agents/office-pc/desktop/demo.iso",
  "algorithm": "sha256"
}
```

小文件可同步返回；大文件建议直接返回 `task_id` 并进入任务系统。

### 压缩与解压

- `POST /api/v1/fs/zip`
- `POST /api/v1/fs/unzip`

### 跨 agent 复制

`POST /api/v1/fs/copy`

```json
{
  "source_virtual_paths": [
    "/agents/office-pc/desktop/demo.txt"
  ],
  "target_virtual_path": "/agents/home-nas/share/inbox",
  "overwrite": false,
  "conflict_policy": "rename",
  "transfer_mode": "auto"
}
```

### 跨 agent 移动

`POST /api/v1/fs/relocate`

说明：

- 同 agent 同 root 内可优化为本地 rename/move
- 跨 agent 时语义上等价于 copy + source delete
- 第一版建议全部任务化，避免 UI 直接假设同步完成

## 7.6 Transfer API

### 创建下载会话

`POST /api/v1/transfers/download-sessions`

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

### 创建上传会话

`POST /api/v1/transfers/upload-sessions`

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

### 查询传输会话

`GET /api/v1/transfers/{transfer_id}`

## 7.7 Tasks API

- `GET /api/v1/tasks`
- `GET /api/v1/tasks/{task_id}`
- `POST /api/v1/tasks/{task_id}/cancel`
- `POST /api/v1/tasks/{task_id}/retry`

任务列表建议支持按以下维度过滤：

- `status`
- `task_type`
- `agent_id`
- `created_by`

## 7.8 Search API

如引入索引，建议提供：

- `GET /api/v1/search/files?q=demo&agent_id=office-pc`
- `GET /api/v1/search/files/by-prefix?virtual_path=/agents/office-pc/desktop`

## 7.9 Audit API

建议提供：

- `GET /api/v1/audit?actor_id=...&action=...&path_prefix=...`

## 7.10 WebSocket 事件

建议延续当前事件通道，但事件 payload 向新模型演进。

建议事件类型：

- `agent.status.changed`
- `root.updated`
- `task.accepted`
- `task.status.changed`
- `transfer.progress`
- `fs.entry.changed`
- `fs.directory.invalidated`

建议统一事件结构：

```json
{
  "kind": "task.status.changed",
  "event_id": "evt_xxx",
  "emitted_at": "2026-04-03T12:00:00Z",
  "payload": {}
}
```

## 7.11 错误模型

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

建议新增错误码：

- `ROOT_NOT_FOUND`
- `VIRTUAL_PATH_INVALID`
- `VIRTUAL_PATH_OUT_OF_SCOPE`
- `CAPABILITY_NOT_SUPPORTED`
- `TRANSFER_MODE_UNAVAILABLE`
- `AGENT_DEGRADED`

## 8. 跨 Agent 传输与任务编排设计

## 8.1 传输拓扑选择

跨 agent 文件复制/移动至少有三种模式：

| 模式 | 优点 | 缺点 |
| --- | --- | --- |
| Server Relay | 实现最简单，调试和审计最集中 | server 带宽和临时缓冲压力大 |
| Client Relay | 前端侧容易理解 | 浏览器不适合作为稳定大文件中转层 |
| Agent-to-Agent | 长期性能和扩展性最好 | 连接协商、鉴权、NAT、失败恢复更复杂 |

## 8.2 推荐演进路线

- 第一阶段：优先支持 `server_relay`
- 第二阶段：引入 `agent_to_agent`
- 第三阶段：增加断点续传、动态选路、限速、失败重试策略

## 8.3 跨 agent copy/relocate 任务语义

建议第一版将跨 agent 操作全部任务化：

```text
提交 copy/relocate 请求
  -> server 校验源/目标权限、能力、在线状态、路径合法性
  -> 创建 FileTask 和 TransferSession
  -> 选择 server_relay 或 agent_to_agent
  -> 推送 task/transfer 事件
  -> UI 在 Tasks Panel 中展示进度与结果
```

对于 `relocate`：

- 同 agent 同 root 内优先本地 move
- 跨 agent 时拆成 copy + source delete
- 如果 delete 失败，应把任务标记为部分失败，并保留可审计状态，而不是假装整体成功

## 9. 权限与安全设计

## 9.1 最小权限粒度

至少应支持：

- 用户级 / 角色级 / token 级主体
- agent 级授权
- root 级授权
- path 前缀级授权
- 操作级授权

## 9.2 写操作安全要求

所有以下操作必须做权限校验和审计：

- 上传
- 创建目录
- 重命名
- 移动
- 删除
- 解压
- 跨 agent copy/relocate
- root 配置修改

## 9.3 路径边界安全

server 和 agent 两侧都应做边界校验：

- `virtual_path` 必须能解析到合法 root
- 解引用后的目标路径不得逃逸 root
- 对 `..`、符号链接、平台路径分隔符、大小写差异进行明确处理
- 对 Windows 保留名、非法字符、尾随点/空格等情况做统一错误转换

## 9.4 Root 暴露治理

不应默认把 agent 的任意路径都暴露给 UI。

应通过 `ManagedRoot` 显式配置：

- 哪些目录可见
- 是否只读
- 是否允许索引
- 是否允许作为跨 agent 写入目标
- 是否允许高风险操作

## 10. 索引、搜索、缓存与文件事件

## 10.1 索引与搜索

如果产品目标是“集中式文件管理器”，全局搜索几乎是必选项，但不一定要放在 MVP 第一阶段。

建议先预留：

- root 是否允许索引
- `IndexRecord` 元数据结构
- `is_stale` 标记
- 离线 agent 搜索结果的可操作性提示

## 10.2 目录缓存

前端当前已有目录缓存思路，迁移后建议统一缓存 key 为 `virtual_path`，并支持：

- 目录展开缓存
- 最近访问路径缓存
- root/agent 状态变化时的缓存失效
- 文件事件触发的局部刷新

## 10.3 文件变更事件

后续若要降低手动刷新依赖，agent 侧需要监听文件系统变化，server 侧做事件聚合，UI 侧根据：

- `fs.entry.changed`
- `fs.directory.invalidated`

做增量更新或局部失效。

第一阶段可仍以手动刷新为主，但事件模型应提前预留。

## 11. 前端迁移设计

## 11.1 当前前端现状

当前前端整体还是“选中一个 agent，再浏览该 agent 的 root_dirs 和目录树”的形态。

现状特征：

- Header 中 agent 下拉框是强主入口
- 左侧树只展示当前 agent 的 `root_dirs`
- 文件列表 API 基本都是 `agentId + path`
- 导航状态和 URL 依赖 `agent`、`path`

## 11.2 前端目标形态

目标形态：

- 左侧树统一展示多个 agent
- agent 下展示 `ManagedRoot`
- root 下展示目录节点
- 主导航状态切换为 `currentVirtualPath`
- 文件面板、预览、操作栏、任务面板都以 `virtual_path` 为主模型
- Header agent 下拉框从“唯一主导航入口”降级为“快速聚焦/过滤入口”

## 11.3 建议新增前端模块

建议新增：

- `src/types/resources.ts`
- `src/lib/virtual-path.ts`
- `src/lib/resource-mappers.ts`
- `src/api/virtual-fs.ts`
- `src/stores/resources.ts`
- `src/stores/virtual-navigation.ts`

## 11.4 建议前端状态模型

### Resource Store

维护：

- `agents`
- `managedRoots`
- `agentStatusMap`
- `rootMap`
- `capabilityMap`

职责：

- 为统一树提供数据源
- 提供 root 只读/可见/能力查询
- 支持 agent/root 状态局部更新

### Virtual Navigation Store

维护：

- `currentVirtualPath`
- `currentRootId`
- `currentAgentId`
- `breadcrumbs`
- `draftPath`
- `navigationPending`

职责：

- URL 与当前路径同步
- 面包屑生成
- 新旧 URL 参数兼容
- 对外只暴露虚拟路径导航接口

### Legacy Adapter

短期提供双向转换：

```text
agent_id + path -> virtual_path
virtual_path -> agent_id + path
```

用途：

- 让旧 store/组件在过渡期继续工作
- 降低一次性大重构风险

### File Capability Context

根据当前 root 和选中项计算：

- 是否只读
- 是否允许上传/删除/移动/跨 agent copy
- 当前操作按钮是否禁用
- 禁用原因是什么

## 11.5 Tree View 迁移设计

当前树结构：

```text
RootDir
  - Directory
    - Directory
```

目标树结构：

```text
All Agents
  - Agent Node
      - Managed Root Node
          - Directory Node
```

### 树节点模型建议

| 字段 | 说明 |
| --- | --- |
| `node_id` | 树节点 ID |
| `node_type` | `system_root` / `agent` / `managed_root` / `directory` / `synthetic_group` |
| `label` | 显示名 |
| `virtual_path` | 对应虚拟路径，agent 分组节点可为空或指向聚合路径 |
| `expandable` | 是否可展开 |
| `status` | 在线/离线/降级等 |
| `readonly` | 是否只读 |
| `capabilities` | 节点能力 |

## 11.6 PathBar 与 URL 迁移

当前 URL：

```text
?agent=office-pc&path=/Users/wolf/Desktop
```

目标 URL：

```text
?virtual_path=/agents/office-pc/desktop/projects
```

初始化兼容规则：

1. 若存在 `virtual_path`，优先按新模型打开
2. 若只有 `agent + path`，通过 legacy adapter 转换为 `virtual_path`
3. 若都不存在，进入默认 root 或最近访问位置

PathBar 迁移后应支持：

- 基于 `virtual_path` 展示面包屑
- 手动输入 `virtual_path`
- 可选展示当前路径映射到哪个 agent/root

## 11.7 Files Panel 与 Action Bar 迁移

Files Panel 目标：

- 基于 `virtual_path` 列目录
- 文件行使用 `FileEntry.virtual_path`
- 显示只读、隐藏、agent/root 辅助信息

Action Bar 目标：

- 普通操作基于当前选中 `virtual_path`
- 跨 agent copy/relocate 入口接入任务系统
- 根据 capability 和 readonly 状态动态禁用按钮
- 对危险操作给出明确提示与失败反馈

## 11.8 Tasks Panel 迁移

任务卡片应补充展示：

- `task_type`
- `status`
- `source_agent_id`
- `target_agent_id`
- `source_virtual_paths`
- `target_virtual_path`
- `bytes_done / bytes_total`
- `error_code / error_message`

跨 agent 任务需要能清楚表达“从哪台 agent 的哪个 root/path 到哪台 agent 的哪个 root/path”。

## 11.9 API 适配层迁移

当前 `src/api/files.ts` 以 `agentId + path` 为核心。

建议新增 `src/api/virtual-fs.ts`，先提供新形态函数：

- `listVirtualFiles(virtualPath)`
- `statVirtualPath(virtualPath)`
- `readVirtualText(virtualPath)`
- `readVirtualBlob(virtualPath)`
- `mkdirVirtualPath(virtualPath)`
- `renameVirtualPath(virtualPath, newName, overwrite)`
- `moveVirtualPath(sourceVirtualPath, targetVirtualPath, overwrite)`
- `deleteVirtualPath(virtualPath, recursive)`
- `copyVirtualPaths(sourceVirtualPaths, targetVirtualPath, options)`

迁移期实现策略：

- 第一阶段：新 adapter 内部仍可调用旧 `/api/agents/{agentId}/...`
- 第二阶段：server 新增 `/api/v1/fs/...` 后切换 adapter
- 第三阶段：旧 API 函数只保留兼容入口或逐步下线

## 12. 前端分阶段迁移计划

## 12.1 阶段 1：引入领域适配层

目标：

- 在前端先建立 `ManagedRoot` / `VirtualPath` 表达
- 尽量少改 UI 行为

建议任务：

- 新增 `virtual-path` 工具
- 新增 `resources` 类型和 mapper
- 将现有 `agent.root_dirs` 包装为临时 `ManagedRoot`
- 新增 `virtual-fs` API adapter，但内部先复用旧接口

## 12.2 阶段 2：统一左侧树资源模型

目标：

- TreeView 可同时承载多个 agent/root

建议任务：

- 新增 `resources` store
- 重构 TreeView 数据源和节点类型
- 显示 agent 在线/离线状态与 root 只读标记
- Header agent 下拉框保留为聚焦入口，不再作为唯一主状态来源

## 12.3 阶段 3：切换主导航状态到 `virtual_path`

目标：

- 页面主路径状态、URL、PathBar 改用 `virtual_path`

建议任务：

- 新增 `virtual-navigation` store
- 支持 `?virtual_path=...` 路由
- 兼容旧 `?agent=...&path=...`
- 面包屑与手动输入路径基于 `virtual_path`

## 12.4 阶段 4：切换文件操作到 `virtual_path`

目标：

- FilesPanel / ContextMenu / ActionBar 不再以 `agent + path` 为主操作上下文

建议任务：

- 文件选中态保存 `virtual_path`
- 读写操作通过 `virtual-fs` adapter 发起
- 接入 root 只读和 capability 判断
- 补充跨 agent copy/relocate 的 UI 入口

## 12.5 阶段 5：跨 agent 任务展示与传输增强

目标：

- 从一个 agent/root 向另一个 agent/root 复制或移动文件，并在任务面板清晰展示进度

建议任务：

- 新增跨 agent 目标选择交互
- 新增冲突策略选择
- Tasks Panel 展示源/目标虚拟路径与传输统计
- 接入 `transfer.progress` 事件

## 12.6 阶段 6：清理 Legacy 模型

目标：

- 逐步把页面主逻辑从 `selectedAgentId + currentPath` 收敛到 `currentVirtualPath`

建议任务：

- 清理仅服务旧路径模型的 state
- 清理旧 API 直接调用点
- 保留必要兼容入口一段时间后再下线
- 更新测试用例和文档

## 13. 当前代码可复用点与重点改造区

## 13.1 可复用点

现有以下模块有较高复用价值：

- `src/stores/agents.ts`
- `src/stores/files.ts`
- `src/stores/navigation.ts`
- `src/api/agents.ts`
- `src/api/files.ts`
- `src/components/tree-view/*`
- `src/components/pathbar/*`
- `src/components/files/*`
- `src/components/tasks/*`
- `src/components/shell/AppShell.vue`

## 13.2 重点改造区

优先改造方向：

- `src/types/api.ts` / 新增资源领域类型
- `src/stores/agents.ts` 与新 `resources` store 的关系
- `src/stores/files.ts` 缓存 key 与路径主模型
- `src/stores/navigation.ts` URL 和导航状态模型
- `src/components/tree-view/TreeView.vue` 从单 agent roots 切到多 agent 统一树
- `src/components/pathbar/*` 从真实路径展示切到虚拟路径展示
- `src/components/tasks/*` 支持跨 agent 源/目标语义

## 14. MVP 建议范围

建议第一版 MVP 先聚焦这些能力：

1. server 能返回 `agents + managed_roots`
2. UI 左侧树能展示多个 agent 和各自 roots
3. 主文件浏览可基于 `virtual_path` 打开目录
4. URL 能用 `virtual_path` 表达当前路径，并兼容旧链接
5. root 只读状态可影响上传/删除/重命名按钮
6. 同 agent 内基础文件操作保持可用
7. 跨 agent copy 先以任务化 + server relay 跑通一条主链路
8. Tasks Panel 能展示跨 agent 任务来源、目标、进度、失败信息

不建议 MVP 一开始就强上：

- agent-to-agent 直传
- 全量文件事件监听
- 全局索引与搜索
- 系统级挂载

## 15. 验收标准

## 15.1 功能验收

- 可以在一个左侧树中看到多个在线/离线 agent
- 每个 agent 下能看到受管 root，并能进入目录
- 可以通过 `virtual_path` 打开目录、刷新目录、预览文件
- 可以在只读 root 上正确禁用写操作
- 可以在可写 root 上创建目录、上传、重命名、删除
- 可以发起跨 agent copy 任务，并看到任务状态和进度
- 旧 `?agent=...&path=...` 链接在过渡期仍能打开

## 15.2 技术验收

- UI 主导航状态最终以 `virtual_path` 为核心
- 新增路径解析和资源映射逻辑有单元测试覆盖
- 目录缓存 key 从裸 `path` 逐步收敛到 `virtual_path`
- server 对 `virtual_path` 做 root 边界校验
- 高风险写操作有权限校验与错误码返回
- task/transfer 事件能驱动 Tasks Panel 更新

## 16. 关键风险与应对

| 风险 | 说明 | 应对 |
| --- | --- | --- |
| 双模型长期并存 | `agent + path` 和 `virtual_path` 共存太久会抬高维护成本 | 设定明确迁移阶段和下线节点，新能力只接新模型 |
| 跨平台路径语义不一致 | Windows/Linux/macOS 在路径、大小写、软链接、保留名等方面差异明显 | 对外统一 `virtual_path`，对内做平台适配和统一错误转换 |
| root 边界逃逸 | 路径穿越或符号链接可能越权访问 root 外目录 | server 和 agent 双侧路径规范化与 root 边界校验 |
| 大文件中转瓶颈 | server relay 简单但可能成为带宽瓶颈 | MVP 先 relay，后续引入 agent-to-agent 和断点续传 |
| TreeView 重构影响现有交互 | 多 agent 统一树会改变展开、缓存、选中逻辑 | 先改数据源和状态层，再逐步替换组件交互 |
| 用户习惯变化 | 老用户习惯先选 agent 再浏览 | 过渡期保留 Header agent 聚焦入口 |

## 17. 待决策问题

建议下一轮优先确认这些问题：

1. 虚拟路径是否固定采用 `/agents/{agent_id}/{root_alias}/...`
2. `root_alias` 是由 agent 配置、server 配置，还是两者合并后以 server 为准
3. 第一版权限模型按 user 直接授权，还是先引入 role
4. 第一版跨 agent copy 是否只支持 `server_relay`
5. `relocate` 跨 agent 失败时如何表达“copy 成功但 source delete 失败”的部分成功状态
6. agent 离线时是否允许展示缓存目录，还是只展示 root 节点和离线态
7. 是否在 MVP 就引入 `GET /api/v1/fs/list?virtual_path=...`，还是先用 adapter 包旧接口过渡
8. 顶部 agent 下拉框最终保留为“聚焦器”，还是在统一树成熟后下线
9. 是否需要第一阶段就定义 `ManagedRoot` 的持久化表，还是先由 `root_dirs` 动态包装生成临时 root
10. 全局搜索是否进入第二阶段还是更靠后

## 18. 建议下一步工作

建议接下来继续输出三类更贴近实现的材料：

1. **MVP PR 拆分计划**
   - 每个 PR 的目标、涉及文件、验收点、回滚策略

2. **前后端数据结构草案**
   - TypeScript interface / Rust struct / JSON schema 对齐

3. **虚拟路径解析与兼容层详细设计**
   - `agent + path <-> virtual_path`
   - root alias 冲突处理
   - 旧链接兼容和缓存 key 迁移策略

---

## 附录 A：与 `docs_plan` 草案的关系

本文档整合并细化了以下规划草案的内容：

- `docs_plan/010-agent_distributed_file_source_plan.md`
- `docs_plan/011-agent_distributed_file_source_domain_model.md`
- `docs_plan/012-agent_distributed_file_source_api.md`
- `docs_plan/013-agent_distributed_file_source_frontend_migration_plan.md`

后续如以本文档为主继续推进实现，可将 `docs_plan` 下草案视为历史规划输入，持续在 `docs_design` 下维护更稳定的设计文档。
