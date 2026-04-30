# T02: 建立共享协议与基础模型

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo check --workspace`

## 目标

在 `common` crate 中沉淀一期共享的协议、错误码、DTO 和任务状态，为 server 与 agent 的通信打基础。

## 依赖

- `001-workspace_bootstrap.md`

## 范围

- 定义消息信封结构。
- 定义消息类型枚举或常量。
- 定义共享数据对象。
- 定义错误结构和错误码。
- 定义任务与传输状态。

## 建议改动

- 增加 `protocol` 模块。
- 增加 `model` 模块。
- 增加 `error` 模块。
- 增加 `task` 模块。

建议优先覆盖的结构：

- `Envelope`
- `AgentNode`
- `FileEntry`
- `FileTask`
- `TransferSession`
- `ApiError` 或同类错误结构

建议优先覆盖的消息类型：

- `agent.register`
- `agent.heartbeat`
- `file.list.request/response`
- `file.stat.request/response`
- `file.mkdir.request/response`
- `file.rename.request/response`
- `file.move.request/response`
- `file.delete.request/response`
- `transfer.download.*`
- `transfer.upload.*`
- `file.zip.request/response`
- `file.unzip.request/response`
- `task.status`
- `task.error`

## 交付物

- 可复用的共享 Rust 类型。
- 基础序列化与反序列化实现。
- 协议字段命名约定文档注释。

## 验收标准

- `server` 与 `agent` 可共同依赖 `common`。
- 关键协议结构支持 `serde` 编解码。
- 错误码至少覆盖离线、路径非法、文件不存在、权限不足、内部错误。

## 非目标

- 不在本任务中落地真实的网络收发。
