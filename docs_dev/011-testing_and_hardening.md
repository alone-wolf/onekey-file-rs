# T11: 测试、日志与稳定性补强

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

补齐一期最关键的测试与运行保护，让系统具备可调试性、可观测性和基本稳定性。

## 依赖

- `003-server_agent_gateway.md`
- `004-agent_runtime_connection.md`
- `005-file_browse_and_stat.md`
- `006-file_mutation_ops.md`
- `007-file_download_relay.md`
- `008-file_upload_relay.md`
- `009-zip_unzip_tasks.md`

## 范围

- 单元测试
- 集成测试
- tracing 日志
- 超时与取消
- 并发限制
- 基础指标

## 建议改动

- 为 `common`、`server`、`agent` 增加测试目录。
- 为关键模块添加 tracing 字段。
- 增加基础配置项：
  - `request_timeout_secs`
  - `heartbeat_timeout_secs`
  - `max_parallel_tasks`
  - `max_transfer_concurrency`

建议优先覆盖的测试：

- register / heartbeat 闭环
- list_dir 闭环
- stat 闭环
- mkdir / rename / move / delete
- upload
- download
- zip / unzip
- 非法路径
- agent 离线

## 交付物

- 一组稳定可运行的单元测试和集成测试。
- 关键路径日志。
- 最小可观测指标或统计输出。

## 验收标准

- 出现失败时可以从日志定位到 `agent_id`、`task_id`、`path`。
- 常见异常路径有覆盖。
- 超时、取消、并发限制具备最小保护。

## 非目标

- 不在本任务中实现高可用集群。
- 不在本任务中实现完整监控平台接入。
