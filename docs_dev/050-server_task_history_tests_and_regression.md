# T50: Server 任务历史测试与回归验证

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test --workspace`

## 目标

为 JSONL 任务历史持久化补齐恢复与运行时写入测试，确保该能力不会破坏现有任务系统行为。

## 依赖

- `011-testing_and_hardening.md`
- `048-server_task_history_restore.md`
- `049-server_task_history_append_integration.md`

## 范围

- server 单元测试
- task history 文件恢复测试
- 运行时写入测试
- 现有任务查询回归

## 建议改动

- `crates/server/src/task_history.rs`
- `crates/server/src/state.rs`
- `crates/server/tests/` 下新增或补充测试

建议优先覆盖的场景：

- JSONL 恢复最后快照
- 重复 `task_id` 覆盖
- 损坏行跳过
- `seed_task` / `store_task_status` / `fail_task` 会触发追加写入
- 恢复后任务查询接口行为正确

## 关键要求

- 自动化测试必须覆盖“恢复”和“追加写入”两条主链路。
- 测试要验证 `result` 字段也能被正确持久化和恢复。
- 不能破坏现有 `/api/tasks` 查询行为。

## 交付物

- 一组任务历史恢复与写入测试。
- 对现有任务系统的回归验证。

## 验收标准

- `cargo test --workspace` 通过。
- JSONL 恢复逻辑有自动化覆盖。
- 运行时写入逻辑有自动化覆盖。
- `TaskSummary.result` 在持久化后可恢复。

## 非目标

- 不在本任务中实现性能压测。
