# 编译速度依赖与 feature 精简计划

## 目标

- 根据 `docs_issue/021-compile-speed-audit-code-review.md` 的高优先级结论，先处理低风险、高收益的 Cargo 配置优化。
- 本轮只做依赖 feature 精简、WebSocket 依赖版本对齐、未使用直接依赖删除或迁移。
- 不处理 `common` logging 拆分、`rust-embed` dev/release 分流、大 crate 拆分等结构性改造。

## 范围

- 根 `Cargo.toml` 的 workspace 依赖声明。
- `crates/server/Cargo.toml`、`crates/common/Cargo.toml`、`crates/agent/Cargo.toml` 的直接依赖归属。
- 因升级 `tokio-tungstenite` 可能导致的最小源码兼容修复。
- `Cargo.lock` 由 Cargo 自动刷新。

## 实施顺序

1. 精简 workspace feature：`tokio`、`time`、`axum`。
2. 将 workspace `tokio-tungstenite` 升级到与 `axum` WebSocket 栈一致的版本。
3. 删除或迁移审计中确认的未使用直接依赖。
4. 运行 `cargo check` 和 `cargo tree --duplicate` 验证编译与重复依赖改善。
5. 补充 `docs_issue/` code-review 复核记录。

