# T07: 文件下载流式中转

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

实现浏览器或调用方通过 server 下载 agent 本地文件，server 仅做流式中转，不做整文件缓存。

## 依赖

- `005-file_browse_and_stat.md`

## 范围

- 下载任务创建。
- agent 分块读取文件。
- server WebSocket 收块并写出 HTTP response。
- 下载取消。
- 下载错误回传。

## 建议改动

- `agent/transfer`
- `agent/task`
- `server/transfer`
- `server/http`

建议优先落地的接口：

- `GET /api/agents/:agent_id/file/download?path=...`

## 关键约束

- 不整文件加载到内存。
- 浏览器取消下载后，server 要向 agent 发取消信号。
- 空闲超时和首包超时要有保护。

## 交付物

- `transfer.download.start/chunk/end` 闭环。
- 可用于浏览器下载的 HTTP 流响应。
- 传输日志与基础错误处理。

## 验收标准

- 中小文件下载稳定。
- 取消下载时相关任务和资源能及时释放。
- 文件不存在或权限不足时能尽早返回错误。

## 非目标

- 不在本任务中实现断点续传。
