# 编译速度依赖与 feature 精简开发执行说明

## 开发任务

1. 修改根 `Cargo.toml`
   - 精简 `tokio`、`time`、`axum` feature。
   - 升级 `tokio-tungstenite`。
   - 删除不再需要的 workspace 依赖声明。
2. 修改成员 `Cargo.toml`
   - 删除未使用直接依赖。
   - 将测试专用依赖移动到 `dev-dependencies`。
3. 处理升级兼容
   - 搜索 `tokio_tungstenite` 和 `tungstenite::Message` 使用点。
   - 对新版本 API 做最小适配。
4. 验证
   - 运行 `cargo check`。
   - 运行 `cargo tree --duplicate`。
   - 必要时运行更窄的测试或二次 check。
5. issue 复核
   - 将本轮 code-review 和剩余问题写入 `docs_issue/`。

## 回归检查

- 服务端与 agent 的 WebSocket 文本消息序列化/反序列化保持一致。
- 测试中 `tracing_subscriber::fmt()` 仍可编译。
- 删除依赖后不出现隐式 transitive dependency 直接引用问题。

