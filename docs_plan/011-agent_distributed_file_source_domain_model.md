# Agent Distributed File Source 领域模型草案

## 1. 文档定位

本文件用于定义 `agent-distributed-file-source` 方案的核心领域模型。

目标是提供一套能够同时服务于：

- server 端资源编排
- agent 端能力上报与执行
- Web UI / 桌面端展示与交互
- API 协议设计
- 后续权限、任务、索引、审计扩展

本文件是**全局模型文档**，不是单纯的 migration 文档。

## 2. 设计原则

### 2.1 统一虚拟命名空间

对外使用统一虚拟路径，不直接暴露底层真实路径。

### 2.2 控制面与执行面分离

- `server` 持有资源视图、权限视图、任务视图
- `agent` 负责本地执行与能力提供

### 2.3 资源受管化

真实目录不是直接裸暴露，而是转化为受管资源对象。

### 2.4 跨平台抽象优先

领域模型应先表达业务意义，再映射到 Windows / Linux / macOS 平台细节。

## 3. 核心实体总览

本方案建议至少包含以下核心实体：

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

## 4. Agent

### 4.1 定义

`Agent` 是一个分布式文件源节点，代表一台受控主机或一个可执行文件操作的远程运行单元。

### 4.2 主要职责

- 上报自身身份与能力
- 暴露若干本地目录为可管理资源
- 执行 server 下发的文件任务
- 返回任务状态、错误与进度
- 发送心跳与文件变更事件

### 4.3 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `agent_id` | string | 稳定唯一标识 |
| `display_name` | string | 用户可读名称 |
| `hostname` | string | 主机名 |
| `os_type` | enum | `windows` / `linux` / `macos` / `other` |
| `arch` | string | CPU 架构 |
| `agent_version` | string | agent 版本 |
| `status` | enum | `online` / `offline` / `degraded` |
| `registered_at` | datetime | 首次注册时间 |
| `last_seen_at` | datetime | 最近心跳时间 |
| `capabilities` | CapabilitySet | 节点能力 |
| `managed_roots` | ManagedRoot[] | 可管理根资源列表 |
| `labels` | string[] | 标签，例如 `office`、`backup` |
| `max_concurrent_tasks` | number | 最大并发任务数 |

### 4.4 状态语义

- `online`：节点正常可用
- `offline`：节点不可连接
- `degraded`：节点在线但部分能力不可用或负载异常

## 5. ManagedRoot

### 5.1 定义

`ManagedRoot` 是从 agent 本地真实目录映射出来的受管资源，是统一虚拟文件空间中的一级管理单元。

### 5.2 为什么需要它

不能让前端和用户直接依赖 agent 原始 `root_dirs`：

- 缺少稳定 ID
- 缺少显示别名
- 缺少权限配置
- 缺少可见性/排序/治理属性

### 5.3 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `root_id` | string | 根资源稳定标识 |
| `agent_id` | string | 所属 agent |
| `alias` | string | 虚拟路径和 UI 使用的别名 |
| `display_name` | string | 更友好的展示名 |
| `real_path` | string | agent 本地真实路径 |
| `virtual_path_prefix` | string | 例如 `/agents/a1/desktop` |
| `readonly` | boolean | 是否只读 |
| `visible` | boolean | 是否向当前用户可见 |
| `allow_indexing` | boolean | 是否参与索引 |
| `allow_cross_agent_write` | boolean | 是否允许跨 agent 写入目标 |
| `sort_order` | number | UI 排序 |
| `icon` | string | UI 图标提示 |
| `quota_bytes` | number \| null | 可选配额 |
| `used_bytes` | number \| null | 可选已用空间 |

### 5.4 约束

- `alias` 在同一个 `agent` 内必须唯一
- `virtual_path_prefix` 必须稳定
- `real_path` 只应在 agent/server 内部可见

## 6. VirtualPath

### 6.1 定义

`VirtualPath` 是系统对外统一使用的路径标识，用于浏览、鉴权、任务编排和审计。

### 6.2 目标

- 对用户统一
- 对 API 统一
- 对权限判断统一
- 对跨平台差异隔离

### 6.3 推荐格式

建议采用：

- `/agents/{agent_id}/{root_alias}`
- `/agents/{agent_id}/{root_alias}/sub/dir/file.txt`

### 6.4 解析结果

一个 `VirtualPath` 被 server 解析后，至少应得到：

- `agent_id`
- `root_id`
- `root_alias`
- `relative_path`
- `real_path`（仅内部使用）

### 6.5 重要规则

- API 层禁止接受绕过 `VirtualPath` 的用户态真实路径
- 所有权限判断应优先基于 `VirtualPath`
- `relative_path` 不允许越出 root 边界

## 7. FileEntry

### 7.1 定义

`FileEntry` 表示目录列举、文件预览、文件详情返回时使用的标准文件对象。

### 7.2 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `virtual_path` | string | 统一虚拟路径 |
| `name` | string | 文件名 |
| `entry_type` | enum | `file` / `directory` / `symlink` / `other` |
| `size` | number | 大小 |
| `modified_at` | datetime \| null | 修改时间 |
| `readonly` | boolean | 是否只读 |
| `hidden` | boolean | 是否隐藏 |
| `mime_type` | string \| null | 可选 MIME |
| `etag` | string \| null | 可选版本标识 |
| `target_virtual_path` | string \| null | 若为软链接可选返回目标 |

### 7.3 设计说明

- `virtual_path` 应替代前端直接依赖的 `agent + path`
- 真实路径不应出现在面向用户的 `FileEntry` 中

## 8. CapabilitySet

### 8.1 定义

`CapabilitySet` 描述 agent 或 root 当前支持的能力集合。

### 8.2 建议能力项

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

### 8.3 作用范围

能力可以存在于两层：

- `Agent` 级：节点总体支持什么
- `ManagedRoot` 级：某个根资源实际上允许什么

## 9. PermissionGrant

### 9.1 定义

`PermissionGrant` 描述某个主体在某个资源范围上的授权。

### 9.2 主体

主体可以是：

- 用户
- 角色
- API token
- 服务账号

### 9.3 资源范围

资源范围可以是：

- 某个 agent
- 某个 root
- 某个虚拟路径前缀

### 9.4 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `grant_id` | string | 授权记录 ID |
| `subject_type` | enum | `user` / `role` / `token` |
| `subject_id` | string | 主体标识 |
| `resource_scope` | enum | `agent` / `root` / `path_prefix` |
| `resource_id` | string | 资源标识 |
| `actions` | string[] | 允许动作 |
| `effect` | enum | `allow` / `deny` |
| `created_at` | datetime | 创建时间 |
| `expires_at` | datetime \| null | 过期时间 |

### 9.5 推荐动作集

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

## 10. FileTask

### 10.1 定义

`FileTask` 是所有异步文件类操作的统一任务对象。

### 10.2 适用场景

- 大文件上传下载
- 哈希计算
- 压缩/解压
- 批量删除
- 跨 agent 复制/移动
- 索引刷新

### 10.3 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `task_id` | string | 任务 ID |
| `task_type` | enum | 任务类型 |
| `status` | enum | 状态 |
| `created_by` | string | 发起人 |
| `source_agent_id` | string \| null | 来源 agent |
| `target_agent_id` | string \| null | 目标 agent |
| `source_virtual_paths` | string[] | 源路径列表 |
| `target_virtual_path` | string \| null | 目标路径 |
| `progress` | object | 统一进度对象 |
| `message` | string \| null | 当前状态说明 |
| `error_code` | string \| null | 错误码 |
| `error_message` | string \| null | 错误描述 |
| `created_at` | datetime | 创建时间 |
| `updated_at` | datetime | 更新时间 |
| `started_at` | datetime \| null | 开始时间 |
| `finished_at` | datetime \| null | 完成时间 |

### 10.4 状态建议

- `accepted`
- `queued`
- `running`
- `paused`
- `completed`
- `failed`
- `cancelled`

## 11. TransferSession

### 11.1 定义

`TransferSession` 描述一次文件内容传输会话，是 `FileTask` 在数据面上的子对象。

### 11.2 需要它的原因

任务表达业务意图，传输会话表达内容搬运过程，两者不是同一层抽象。

### 11.3 建议字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `transfer_id` | string | 传输会话 ID |
| `task_id` | string | 所属任务 |
| `mode` | enum | `upload` / `download` / `relay` / `agent_to_agent` |
| `bytes_total` | number \| null | 总大小 |
| `bytes_done` | number | 已传输大小 |
| `throughput_bps` | number \| null | 实时速率 |
| `checkpoint` | string \| null | 断点信息 |
| `status` | enum | 传输状态 |
| `updated_at` | datetime | 更新时间 |

## 12. AgentHeartbeat

### 12.1 定义

`AgentHeartbeat` 是节点健康与基础资源状态的周期性上报对象。

### 12.2 建议字段

- `agent_id`
- `reported_at`
- `status`
- `cpu_load`
- `memory_usage`
- `disk_status`
- `active_task_count`
- `last_error`

### 12.3 作用

- UI 在线状态展示
- 调度器选路
- 告警与降级

## 13. AuditRecord

### 13.1 定义

`AuditRecord` 用于记录关键操作、敏感访问与系统治理动作。

### 13.2 建议字段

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

### 13.3 应记录的动作

- 删除
- 覆盖
- 跨 agent 复制/移动
- root 配置修改
- 权限修改
- 登录与 token 使用

## 14. IndexRecord

### 14.1 定义

`IndexRecord` 是面向搜索和全局视图的元数据索引对象。

### 14.2 建议字段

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

## 15. 实体关系

建议关系如下：

- 一个 `Agent` 拥有多个 `ManagedRoot`
- 一个 `ManagedRoot` 对应一段 `VirtualPath` 前缀
- 一个 `VirtualPath` 可映射到一个 `FileEntry`
- 一个 `FileTask` 可关联多个源 `VirtualPath`
- 一个 `FileTask` 可包含一个或多个 `TransferSession`
- 一个 `PermissionGrant` 作用在 `Agent` / `ManagedRoot` / `VirtualPath` 范围
- 一个 `AuditRecord` 可关联一次 `FileTask`

## 16. 建议优先冻结的模型

为了减少未来返工，建议优先冻结以下对象的语义：

- `Agent`
- `ManagedRoot`
- `VirtualPath`
- `FileTask`

这四个对象稳定后，API 和 UI 才容易持续演进。

## 17. 下一步建议

下一步应基于本领域模型继续产出：

- API 草案
- 权限模型草案
- 数据库表结构或持久化模型草案
- 前端状态模型与迁移计划
