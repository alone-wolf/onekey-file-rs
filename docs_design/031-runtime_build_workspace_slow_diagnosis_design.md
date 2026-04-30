# onekey-runtime `build-workspace` 卡顿诊断设计

## 问题定义

`onekey-runtime` 启动 `server` 服务时会同步执行 `before_start` actions。当前 `build-workspace` 配置为：

```yaml
build-workspace:
  executable: "cargo"
  args: ["build", "--workspace"]
  cwd: "."
  timeout_secs: 30000
```

这意味着：

- 启动 `server` 前必须完整执行一次 `cargo build --workspace`
- 该命令会构建 workspace 内所有 crate，而不是仅构建 `server`
- 首轮构建、依赖变更、目标目录失效或锁等待都会直接阻塞运行时启动

## 诊断思路

### 1. 区分“真的卡住”与“正常慢”

先确认：

- 是否只有首轮构建慢
- 二次启动是否仍然慢
- 终端是否有持续编译输出
- 是否出现 `Blocking waiting for file lock on build directory`

### 2. 对齐 `onekey-runtime` 与直接命令行为

分别观察：

- 直接执行 `cargo build --workspace`
- 通过 `onekey-runtime` 执行 `build-workspace`

若两者耗时一致，问题更可能在命令本身；
若只有 `onekey-runtime` 场景异常，则再关注运行时日志刷新、动作超时、输出缓冲或串行链路。

### 3. 识别不必要的构建范围

当前运行时真正启动的是：

- `./target/debug/onekey-files-server`
- `./target/debug/onekey-files-agent`

但 `build-workspace` 会编译整个 workspace。若 workspace 中存在无需参与本次启动的 crate，也会放大等待时间。

### 4. 识别构建失效来源

重点检查：

- `Cargo.toml` / `Cargo.lock` 是否频繁变化
- 是否存在 `build.rs`
- `web/dist`、生成配置文件、日志文件是否误触发重建
- 是否有并发 `cargo` 进程竞争同一 `target`

## 验收标准

- 可以用证据解释“为什么慢”。
- 可以说明是预期现象还是配置不合理。
- 给出最小风险的优化建议，并注明是否需要代码变更。
