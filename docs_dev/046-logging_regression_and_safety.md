# T46: 日志回归验证与敏感信息检查

## 状态

- [x] 已完成（2026-03-31）

## 完成记录

- 已补充 `ONEKEY_LOG_FORMAT` 的单元测试，覆盖默认值、`json` 和未知值回退。
- 已更新 `README.md` 的日志章节，补充格式切换、调试组合、敏感信息约束和人工验证步骤。
- 已通过全工作区测试验证日志改造未破坏既有功能链路。

## 验证

- `cargo fmt --all`
- `cargo test --workspace`

## 目标

为标准化日志方案补齐回归验证，确保关键事件都有输出，同时不会把敏感认证信息打印到终端或日志文件中。

## 依赖

- `042-logging_schema_and_runtime_format.md`
- `043-agent_operation_and_transfer_logs.md`
- `044-server_auth_connection_logs.md`
- `045-server_request_task_forward_logs.md`
- `011-logging_standardization.md`

## 范围

- 增加日志相关测试或最小替代验证步骤。
- 验证 text/json 两种格式的基本可用性。
- 验证关键日志点存在。
- 验证敏感字段不会出现在日志中：
  - Web 密码
  - JWT 原文
  - agent token 原文
  - 文件内容
- README 或运行文档补充日志相关 env 和调试建议。

## 建议改动

- `crates/agent/tests/*`
- `crates/server/tests/*`
- `README.md`
- `docs_design/011-logging_standardization.md` 按需回填实现差异

## 关键要求

- 必须至少覆盖：
  - agent 文件操作日志
  - server 登录/鉴权日志
  - server 任务流转日志
- 如果不做全自动日志断言，必须写清楚明确的人工验证步骤。
- 验证结果应能说明默认 `RUST_LOG=info` 足够观察主要行为。

## 交付物

- 日志回归验证记录。
- 敏感信息检查结果。
- 日志使用说明补充。

## 验收标准

- 关键运行路径具备自动化测试或明确的替代验证步骤。
- 文档可指导开发者开启和读取标准化日志。
- 敏感信息不出现在默认日志输出中。

## 非目标

- 不在本任务中实现完整日志平台接入。
