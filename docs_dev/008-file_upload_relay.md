# T08: 文件上传流式中转

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

实现浏览器或调用方通过 server 上传文件到 agent 指定路径，server 仅做流式转发。

## 依赖

- `005-file_browse_and_stat.md`

## 范围

- 上传任务创建。
- server 读取 HTTP body 流。
- server 将数据块转发给 agent。
- agent 分块写入文件。
- 上传取消与失败清理。

## 建议改动

- `agent/transfer`
- `agent/task`
- `server/transfer`
- `server/http`

建议优先落地的接口：

- `POST /api/agents/:agent_id/file/upload?path=...`

## 关键约束

- 上传未完成前建议落到临时文件。
- 成功后再原子替换为正式文件。
- 浏览器中断上传时，server 要通知 agent 取消。
- 目标路径不可写时要在早期失败。

## 交付物

- `transfer.upload.start/chunk/end` 闭环。
- 上传失败清理逻辑。
- 上传进度统计基础结构。

## 验收标准

- 中小文件上传稳定。
- 中断上传不会留下损坏正式文件。
- 路径非法、目标不可写、空间不足等错误可正确上报。

## 非目标

- 不在本任务中实现秒传或断点续传。
