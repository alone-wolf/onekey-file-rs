# T67: 跨 Agent 任务与传输 MVP

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cargo test -p onekey-files-server --test e2e`
  - `cargo test --workspace`

## 目标

先打通跨 agent 复制任务的最小闭环，采用任务化 + `server_relay` 模式。

## 前置依赖

- `docs_dev/063-server_managed_roots_and_agents_api.md`
- `docs_dev/066-virtual_fs_adapter_and_file_operations.md`

## 交付物

- `POST /api/v1/fs/copy`
- 基础 `FileTask` / `TransferSession` 输出
- `server_relay` 的最小实现
- 前端跨 agent 复制入口

## 非目标

- 本阶段不要求实现 agent-to-agent 直传
- 本阶段不强求跨 agent relocate 全量支持

## 建议改动范围

- server 任务创建逻辑
- server 传输调度逻辑
- 事件流 `task.status.changed` / `transfer.progress`
- 前端复制目标选择交互
- Tasks Panel 基础支持

## 实施步骤

1. 定义 `POST /api/v1/fs/copy`
2. 服务端校验：
   - 源路径合法
   - 目标路径合法
   - 源/目标权限
   - 源/目标 agent 在线状态
3. 创建 `FileTask`
4. 创建 `TransferSession`
5. 用 `server_relay` 跑通实际拷贝
6. 通过 WebSocket 推送任务状态和进度
7. 前端支持选择跨 agent 目标 root/path

## 冲突策略

MVP 建议先支持：

- `overwrite=false`
- `conflict_policy=rename`

## 验收标准

- 用户可从 Agent A 的 root 复制文件到 Agent B 的 root
- 前端可看到任务状态变化和传输进度
- 失败时能看到明确错误信息

## 风险提示

- `server_relay` 简单但成本高，务必把实现限制在 MVP 范围

## 建议 PR 范围

- 后端 copy API + 任务模型 + 最小前端入口
