# 编译速度优化审计问题清单

## 审计范围

- 审计目标：按用户 checklist 检查当前 Rust workspace 的编译速度瓶颈，并列出问题所在。
- 本轮性质：静态 code-review + cargo 编译/依赖分析，不修改业务代码。
- 相关前置文档：
  - `docs_plan/043-compile_speed_audit_plan.md`
  - `docs_design/044-compile_speed_audit_design.md`
  - `docs_dev/105-compile_speed_audit_task_pack.md`

## 执行命令与基线

- `cargo build --timings`
  - 现有 workspace `target/`：完成，用时 `41.52s`。
  - timing 报告：`target/cargo-timings/cargo-timing-20260416T083126.11059Z.html`。
  - 主要信号：仅 `onekey-files-server` 相关 unit 被重编，仍耗时约 `40s`，说明 server crate 本身的增量重编成本偏高。
- `CARGO_TARGET_DIR=/tmp/onekey-files-rs-audit-target cargo build --timings`
  - 隔离冷构建：完成，用时 `20.96s`。
  - timing 报告：`/tmp/onekey-files-rs-audit-target/cargo-timings/cargo-timing-20260416T083245.003487Z.html`。
- `cargo tree --duplicate`
  - 完成，发现多组重复版本依赖。
- `cargo tree --workspace --edges normal,build --prefix depth --no-dedupe`
  - 完成，发现 build 路径最大深度：agent `10`、common `8`、server `12`。
- `CARGO_TARGET_DIR=/tmp/onekey-files-rs-audit-check cargo check`
  - 隔离冷 check：完成，用时 `21.22s`。
  - 与隔离冷 build 相比没有显著收益，说明本仓库当前更受依赖/build-script/proc-macro 前端成本影响，而不是链接单点影响。

## Timing 热点

按隔离冷构建的 cargo timings 汇总，编译或 build script 耗时超过 `1s` 的高关注项包括：

| crate | 观测耗时 | 问题信号 |
| --- | ---: | --- |
| `thiserror@2.0.18` | `7.93s` | proc-macro/build-script 链，且还有 `thiserror@1.0.69` 重复版本 |
| `libc@0.2.183` | `7.28s` | native/system 基础依赖，通常由网络/系统依赖链带入 |
| `tokio@1.50.0` | `5.84s` | workspace 使用 `features = ["full"]`，明显过宽 |
| `zerocopy@0.8.48` | `5.72s` | 下游依赖带入，属于依赖树成本 |
| `onekey-files-server@0.1.0` | `5.65s` | server build script + crate 自身编译成本 |
| `serde@1.0.228` | `5.21s` | derive/proc-macro 基础链 |
| `time@0.3.47` | `5.20s` | 当前启用了未观察到使用的 `formatting/macros/parsing` features |
| `ring@0.17.14` | `5.17s` | native/C 编译，由 `jsonwebtoken` 带入 |
| `serde_json@1.0.149` + `zmij@1.0.21` | `9.19s` | JSON 栈和其构建脚本成本较高 |
| `futures-util@0.3.32` | `3.73s` | async 生态核心依赖 |
| `rust-embed@8.11.0` | `2.74s` | dev 构建也编译嵌入资源宏 |
| `axum@0.8.8` | `2.32s` | web 框架主依赖，当前还启用了疑似未用的 `macros` feature |

## 已确认问题

### 1. `tokio` 使用 `full` feature

- 位置：`Cargo.toml` 中 `tokio = { version = "1", features = ["full"] }`。
- 证据：源码使用集中在 `fs`、`sync`、`time`、`task/spawn`、`select!`、`net::TcpListener`、`#[tokio::main]`、测试中的 `tokio::io`。
- 影响：`tokio` 是 cold build 的高耗时 crate，`full` 会打开大量未必需要的模块。
- 建议：拆成最小集合，例如先验证 `["rt-multi-thread", "macros", "sync", "time", "fs", "net", "io-util"]`，测试需要的 feature 可单独评估。
- 优先级：高。

### 2. WebSocket 依赖重复版本

- 位置：workspace 直接声明 `tokio-tungstenite = "0.24"`，同时 `axum@0.8.8` 的 `ws` feature 带入 `tokio-tungstenite@0.28.0`。
- `cargo tree --duplicate` 发现：
  - `tokio-tungstenite v0.24.0` 与 `v0.28.0`
  - `tungstenite v0.24.0` 与 `v0.28.0`
  - `thiserror v1.0.69` 与 `v2.0.18`
  - `rand/rand_core/rand_chacha/getrandom` 多版本链
- 影响：重复编译 websocket、随机数和错误处理依赖链。
- 建议：优先评估将 workspace `tokio-tungstenite` 升到与 `axum` 对齐的 `0.28`，消除重复链。
- 优先级：高。

### 3. 存在疑似未使用或位置不合理的直接依赖

- `crates/server/Cargo.toml`
  - `http-body-util.workspace = true`：源码未发现直接使用。
  - `tower-http.workspace = true`：源码未发现直接使用。
  - `tracing-subscriber.workspace = true`：生产源码未直接使用，仅测试中直接调用，可考虑移动到 `dev-dependencies`。
- `crates/common/Cargo.toml`
  - `bytes.workspace = true`：`crates/common/src` 未发现直接使用。
- `crates/agent/Cargo.toml`
  - `tracing-subscriber.workspace = true`：`crates/agent/src` 未发现直接使用。
- 影响：直接依赖会扩大 crate 的编译输入与特征传播面；即使部分依赖也被其他路径带入，清理后能降低耦合与后续 rebuild 风险。
- 建议：用 `cargo check` 验证后删除未使用依赖，或将仅测试使用的依赖移动到 `dev-dependencies`。
- 优先级：高。

### 4. `common` crate 绑定了较重的 logging 初始化栈

- 位置：
  - `crates/common/Cargo.toml` 依赖 `tracing-subscriber`。
  - `crates/common/src/logging.rs` 暴露 `init_tracing()` 并启用 `env-filter/fmt/json`。
  - `crates/server/src/main.rs` 与 `crates/agent/src/main.rs` 通过 `onekey_files_common::logging::init_tracing()` 初始化日志。
- 影响：
  - `onekey-files-common` 是 server/agent 的公共基础 crate，日志初始化放在 common 会让公共模型层携带 `tracing-subscriber`、`tracing-serde`、`serde_derive` 等链。
  - build 依赖深度中 common 最大路径为 `common -> tracing-subscriber -> tracing-serde -> serde -> serde_derive -> syn -> quote -> proc-macro2 -> unicode-ident`。
- 建议：将 logging 初始化移动到二进制入口或单独 `common-logging`/可选 feature，保持 `common` 模型协议层轻量。
- 优先级：高。

### 5. `rust-embed` 在 dev 构建中也参与编译

- 位置：`crates/server/src/web_ui.rs` 使用 `#[derive(RustEmbed)]` 和 `#[folder = "../../web/dist"]`。
- 证据：隔离冷构建中 `rust-embed@8.11.0` 耗时约 `2.74s`；`onekey-files-server` build script run 约 `2.62s`。
- 额外信号：`crates/server/build.rs` 对 `web/dist` 设置 `cargo:rerun-if-changed`，release 才检查资产，但 dev 构建仍需要执行 build script 和编译 embed 宏。
- 建议：dev 模式从磁盘读取 web 资源，release 模式再启用 `rust-embed`；或用 feature gate 控制嵌入。
- 优先级：中高。

### 6. `time` feature 过宽

- 位置：`Cargo.toml` 中 `time = { version = "0.3", features = ["formatting", "macros", "parsing", "serde"] }`。
- 证据：源码主要使用 `OffsetDateTime::now_utc()`、`from_unix_timestamp()`、序列化字段；未发现 `time::macros`、`format_description` 或显式 parse/format API。
- 影响：`time@0.3.47` 是 timings 高耗时项，feature 精简收益值得验证。
- 建议：优先尝试保留 `["serde"]`，若测试失败再补回真实需要的 feature。
- 优先级：中。

### 7. `axum` 的 `macros` feature 疑似未使用

- 位置：`Cargo.toml` 中 `axum = { version = "0.8", features = ["ws", "macros"] }`。
- 证据：源码发现 websocket 使用，但未发现 `debug_handler` 或 axum derive/request 宏使用。
- 影响：会额外引入 `axum-macros` 与 proc-macro 链。
- 建议：移除 `macros` feature 后跑 `cargo check` 与测试验证。
- 优先级：中。

### 8. native 依赖 `ring` 是明确热点

- 位置：`jsonwebtoken@9.3.1 -> ring@0.17.14`。
- 证据：`ring@0.17.14` timings 聚合约 `5.17s`。
- 影响：native/C 编译成本高，冷构建和 CI 首次构建受影响明显。
- 建议：若 JWT 算法只需 HMAC，可评估是否有不依赖 `ring` 的替代路径；若需要当前算法，优先配合 `sccache` 缓存 native 编译。
- 优先级：中。

### 9. server crate 增量重编成本偏高

- 证据：现有 workspace `target/` 下的 `cargo build --timings` 只重编 server 相关 unit，却耗时 `41.52s`。
- 结构信号：
  - `crates/server/src/state.rs` 约 `1442` 行。
  - `crates/server/src/handlers.rs` 约 `1156` 行。
  - `crates/agent/src/runtime.rs` 约 `1496` 行。
- 影响：修改高频模块容易触发大 crate 的前端分析/codegen，降低增量编译体验。
- 建议：中长期按稳定模型、协议、任务调度、web handler、传输逻辑拆分 crate 或至少拆分模块边界，减少 rebuild 传播。
- 优先级：中。

### 10. proc-macro 压力集中在协议模型和错误类型

- 证据：
  - `crates/common/src/task.rs` 有 `31` 个 derive 位置。
  - `crates/common/src/model.rs` 有 `10` 个 derive 位置。
  - `serde_derive@1.0.228`、`syn@2.0.117`、`proc-macro2@1.0.106` 均在 timings 中超过或接近热点阈值。
  - 存在 `thiserror` derive，但未发现 `async_trait`。
- 影响：协议模型变动会触发 derive 宏重新展开；common 又被 server/agent 同时依赖。
- 建议：短期不建议手写大量 serde 实现；优先通过依赖去重和 feature 精简降低宏链重复。若模型趋于稳定，可考虑独立 crate 并减少其变动频率。
- 优先级：中低。

### 11. `sccache` 未作为 Cargo/Rust 编译器包装器启用

- 证据：本机存在 `/opt/homebrew/bin/sccache`，但 `RUSTC_WRAPPER` 未设置。
- 影响：冷构建、CI 构建和 native/proc-macro 依赖重复编译无法充分复用缓存。
- 建议：本地和 CI 设置 `RUSTC_WRAPPER=sccache`，并监控 `sccache --show-stats`。
- 优先级：中。

### 12. 未发现 CI/Docker 编译缓存配置

- 证据：仓库未发现 `.github/workflows/**`、`Dockerfile*`、`.cargo/config.toml` 等相关文件。
- 影响：如果后续接入 CI 或 Docker 构建，默认会重复下载/编译依赖。
- 建议：接入 CI 时加入 `Swatinem/rust-cache` 或等效 `actions/cache`；Docker 构建使用 `cargo-chef` 或分层缓存 `Cargo.lock`/`Cargo.toml`/`target`。
- 优先级：中低。

## 未发现明显问题或仅低优先级关注

- 未发现 `serde_json + simd-json` 同时引入。
- 未发现 `chrono`，项目已使用 `time`。
- `reqwest + hyper` 不是生产 build 路径的直接重叠：`reqwest` 当前在 `crates/server` 的 `dev-dependencies`，主要影响测试/开发依赖树；但测试构建路径会因 `reqwest` 引入更深的 URL/IDNA/ICU/native-tls 相关依赖，应作为 CI/test 优化项关注。
- 未发现 `macro_rules!` 热点。
- 未发现 `async_trait`。
- 未发现 LTO 或高优化 dev profile 配置导致的编译变慢。

## 建议处理顺序

1. 去重 websocket 栈：升级 workspace `tokio-tungstenite` 到与 `axum` 对齐的版本并验证。
2. 精简 features：先处理 `tokio full`、`axum macros`、`time formatting/macros/parsing`。
3. 删除或迁移未使用直接依赖：`http-body-util`、`tower-http`、`common bytes`、`agent tracing-subscriber`、`server tracing-subscriber`。
4. 降低 common 耦合：把 logging 初始化从 common 模型协议层拆出去或 feature gate。
5. 对 `rust-embed` 做 dev/release 分流。
6. 配置 `sccache`，优先缓存 native/proc-macro 依赖。
7. 中长期拆分 server/agent 大文件和高频改动模块，降低增量重编传播。

