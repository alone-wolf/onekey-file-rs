# 编译速度依赖与 feature 精简 code review

## 变更范围

- 精简 workspace feature：
  - `axum` 去掉未使用的 `macros`
  - `time` 收缩为 `serde`
  - `tokio` 从 `full` 收缩为 `fs`、`io-util`、`macros`、`net`、`rt-multi-thread`、`sync`、`time`
- 对齐 WebSocket 依赖：
  - `tokio-tungstenite` 从 `0.24` 升级到 `0.28`
- 删除或迁移未使用直接依赖：
  - 删除 workspace `http-body-util`、`tower-http`
  - 删除 `server` 生产依赖中的 `http-body-util`、`tower-http`
  - 将 `server` 的 `tracing-subscriber` 迁移到 `dev-dependencies`
  - 删除 `common` 的 `bytes`
  - 删除 `agent` 的 `tracing-subscriber`
  - 删除 `bytes` 未使用的 `serde` feature

## 验证结果

- `cargo check`
  - 结果：通过
- `cargo tree --duplicate`
  - `tokio-tungstenite` 双版本已消除
  - `tungstenite` 双版本已消除
  - `thiserror` 双版本已消除
  - `rand/rand_core/rand_chacha` 因 WebSocket 栈带来的重复已消除
- `Cargo.lock`
  - 已收敛掉 `axum-macros`、`tokio-tungstenite 0.24`、`tungstenite 0.24`、`thiserror 1.x` 等不再需要的项

## 本轮结论

- 本轮变更达成了审计结论中的第一批高收益低风险目标。
- 当前剩余主要编译速度问题仍包括：
  - `common` 挂载 `tracing-subscriber` 的耦合过高
  - `rust-embed` 在 dev 构建中仍参与编译
  - `ring/jsonwebtoken` 的 native 编译成本
  - `server` / `agent` 大模块导致的增量重编传播

## code review 结论

- 未发现本轮 Cargo 配置改动引入新的静态问题。
- 本轮可作为独立提交或下一轮编译速度优化的基础。

