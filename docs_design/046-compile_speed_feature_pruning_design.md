# 编译速度依赖与 feature 精简设计

## 设计边界

- 保持运行时行为不变：只移除未观察到使用的 feature 或直接依赖。
- 优先使用 Cargo resolver 2 的 workspace 依赖收敛能力，避免成员 crate 自行漂移。
- 升级 WebSocket 客户端栈时，以 `axum` 当前依赖的 `tokio-tungstenite` 版本为对齐目标，减少重复编译链。

## 方案

### Feature 精简

- `tokio`
  - 从 `full` 改为源码实际使用集合。
  - 保留 `rt-multi-thread`、`macros`、`sync`、`time`、`fs`、`net`、`io-util`。
- `time`
  - 保留 `serde`。
  - 移除未观察到使用的 `formatting`、`macros`、`parsing`。
- `axum`
  - 保留 WebSocket 所需的 `ws`。
  - 移除未观察到使用的 `macros`。

### 依赖对齐

- 将 workspace `tokio-tungstenite` 从 `0.24` 升级到 `0.28`，与 `axum@0.8` 的 WebSocket 依赖链对齐。
- 如果新版本 API 对 `Message::Text` 或 `Message::Binary` 类型更严格，仅做局部 `.into()` / `as_ref()` 兼容修复。

### 未使用直接依赖处理

- 删除 `server` 生产依赖中未直接使用的 `http-body-util`、`tower-http`。
- 将 `server` 中仅测试直接使用的 `tracing-subscriber` 迁移到 `dev-dependencies`。
- 删除 `common` 未直接使用的 `bytes`。
- 删除 `agent` 未直接使用的 `tracing-subscriber`。
- workspace 级依赖如果已无成员引用，则同步删除。

## 验收标准

- `cargo check` 通过。
- `cargo tree --duplicate` 中不再出现 `tokio-tungstenite` / `tungstenite` 双版本。
- 变更范围集中在 Cargo 配置、锁文件和必要的 WebSocket API 兼容修复。

