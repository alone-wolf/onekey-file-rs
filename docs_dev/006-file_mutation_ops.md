# T06: 基础文件变更操作

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

实现一期核心文件变更操作，包括创建目录、重命名、移动、删除，并统一行为和错误模型。

## 依赖

- `005-file_browse_and_stat.md`

## 范围

- `mkdir`
- `rename`
- `move`
- `delete`
- 覆盖冲突与危险操作处理

## 建议改动

- `agent/fs`
- `agent/task`
- `server/dispatcher`
- `server/http`

建议优先落地的接口：

- `POST /api/agents/:agent_id/file/mkdir`
- `POST /api/agents/:agent_id/file/rename`
- `POST /api/agents/:agent_id/file/move`
- `POST /api/agents/:agent_id/file/delete`

## 关键约束

- `rename` 偏向同目录内改名。
- `move` 支持跨目录移动。
- `move` 需要阻止目录移动到自身子目录。
- 跨文件系统移动失败时，可以按约定退化为复制后删除。
- 删除目录时要明确是否允许递归删除。

## 交付物

- 四类文件操作 API。
- 统一的错误响应。
- 最小行为说明文档或注释。

## 验收标准

- 成功路径可重复验证。
- 冲突路径和非法路径有清晰反馈。
- `move` 与 `rename` 的语义在代码和接口层都清楚。

## 非目标

- 不在本任务中做回收站或软删除。
