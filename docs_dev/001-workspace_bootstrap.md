# T01: 改造为 Workspace 骨架

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo check --workspace`

## 目标

把当前单 crate Rust 工程改造成可长期演进的 workspace 骨架，为后续 `common`、`server`、`agent`、`web` 分层开发铺路。

## 依赖

- 无

## 范围

- 改造根 `Cargo.toml` 为 workspace。
- 新建 `crates/common`。
- 新建 `crates/server`。
- 新建 `crates/agent`。
- 保留 `web/` 目录占位。
- 为每个 crate 提供最小可编译入口。

## 建议改动

- 根目录建立 workspace members。
- `common` 提供基础导出模块。
- `server` 提供最小 `main.rs` 或 `lib.rs`。
- `agent` 提供最小 `main.rs` 或 `lib.rs`。
- 增加基础 `.gitignore`。
- 补一份简短的仓库结构说明。

## 交付物

- workspace 结构可被 `cargo metadata` 正常识别。
- `crates/common/Cargo.toml`
- `crates/server/Cargo.toml`
- `crates/agent/Cargo.toml`
- `web/README.md` 或占位说明文件。

## 验收标准

- 根目录执行 `cargo check --workspace` 可以通过。
- 各 crate 名称、路径和职责清晰。
- 后续任务不需要再做大规模目录迁移。

## 非目标

- 不在本任务中实现业务协议。
- 不在本任务中接入 Axum 或 WebSocket 逻辑。
