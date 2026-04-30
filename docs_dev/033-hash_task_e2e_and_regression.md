# T33: Hash 异步任务 E2E 与回归验证

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test --workspace`

## 目标

为 hash 异步任务化补齐端到端验证，覆盖任务启动、结果回传、异常路径和基础回归，保证改造后链路稳定。

## 依赖

- `011-testing_and_hardening.md`
- `030-agent_hash_async_task.md`
- `031-server_hash_task_api_and_state.md`
- `032-web_hash_task_flow.md`

## 范围

- server e2e
- common 模型测试补强
- hash 异步任务异常路径
- 现有任务系统回归

## 建议改动

- `crates/server/tests/e2e.rs`
- `crates/common/tests/protocol.rs`
- 视情况补充 `agent` 或 `server` 单元测试

建议优先覆盖的场景：

- hash 接口返回 accepted
- 轮询任务直到 completed
- `result.digest` 正确
- 非文件路径失败
- 非法算法失败
- 其他任务能力未被本次改造破坏

## 关键要求

- 测试应从“同步拿 digest”切换为“启动任务后读取任务结果”。
- 失败态既要验证状态，也要验证错误信息可见。
- 回归范围至少覆盖 zip/unzip 与任务列表查询，防止 `result` 字段扩展破坏既有逻辑。

## 交付物

- 一组覆盖 hash 异步任务主链路的测试。
- 对异常路径和任务结果模型的回归验证。

## 验收标准

- `cargo test --workspace` 通过。
- hash 任务主链路有稳定 e2e 覆盖。
- 关键异常路径有断言。
- 本次模型扩展未破坏既有任务功能。

## 非目标

- 不在本任务中引入浏览器自动化测试。
