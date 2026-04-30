# T05: 目录浏览与文件元数据查询

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

打通第一条业务闭环，让 server 能把列目录和文件元数据请求下发给 agent，并返回给调用方。

## 依赖

- `002-common_protocol_models.md`
- `003-server_agent_gateway.md`
- `004-agent_runtime_connection.md`

## 范围

- Agent 侧文件系统读取能力。
- Server 侧请求转发与响应关联。
- HTTP API: 列目录和文件元数据。
- 常见错误处理。

## 建议改动

- `agent/fs`
- `agent/task`
- `server/dispatcher`
- `server/http`

建议优先落地的接口：

- `GET /api/agents/:agent_id/files?path=...`
- `GET /api/agents/:agent_id/file/stat?path=...`

## 交付物

- `file.list.request/response` 闭环。
- `file.stat.request/response` 闭环。
- 至少一条集成测试或手工验证脚本。

## 验收标准

- 能返回文件名、类型、大小、修改时间、只读状态。
- 无效路径、目标不存在、目标不是目录等错误明确返回。
- 大目录读取不会导致 server 主线程阻塞。

## 非目标

- 不在本任务中实现上传下载。
