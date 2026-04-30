# T09: 压缩与解压任务

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

实现 `zip` 与 `unzip` 异步任务，让 agent 能执行压缩和解压，并把进度和结果返回给 server。

## 依赖

- `005-file_browse_and_stat.md`
- `006-file_mutation_ops.md`

## 范围

- `file.zip.request/response`
- `file.unzip.request/response`
- `task.status`
- `transfer.progress`
- `zip` 与 `unzip` 的基础安全校验

## 建议改动

- `agent/fs` 或新增 `agent/archive`
- `agent/task`
- `server/dispatcher`
- `server/http`
- `server/ws_client` 或事件广播模块

建议优先落地的接口：

- `POST /api/agents/:agent_id/file/zip`
- `POST /api/agents/:agent_id/file/unzip`

## 关键约束

- 一期只支持 `zip` 格式。
- `zip` / `unzip` 按异步任务处理。
- `unzip` 必须阻止路径穿越写出。
- 要明确目标已存在时的覆盖策略。

## 交付物

- 压缩任务 API。
- 解压任务 API。
- 任务状态更新机制。
- 最小进度上报。

## 验收标准

- 小到中等目录压缩可用。
- 解压能拦截恶意条目或非法写出路径。
- 前端或调用方可以读取任务进度和最终状态。

## 非目标

- 不在本任务中支持 `tar.gz`、`7z` 或密码压缩包。
