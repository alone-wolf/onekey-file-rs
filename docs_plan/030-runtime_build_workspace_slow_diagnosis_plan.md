# onekey-runtime `build-workspace` 卡顿诊断规划

## 背景

使用 `onekey-runtime` 启动当前项目时，`server` 服务的 `before_start` 会先执行：

1. `build-web`
2. `build-workspace`

当前现象是运行进入 `build-workspace` 后停留时间较长，用户体感为“卡很久”。

## 目标

- 复现 `build-workspace` 的实际耗时与输出行为。
- 判断这是正常的首轮编译耗时、增量编译失效，还是被某个依赖/锁/脚本阻塞。
- 明确瓶颈位于：
  - `cargo` 依赖解析
  - Rust workspace 编译
  - 构建脚本
  - 文件锁等待
  - `onekey-runtime` 对子进程输出的处理
- 输出可执行的优化建议或修复方向。

## 范围

- 只聚焦 `onekey-tasks.yaml` 中 `build-workspace` 启动路径。
- 优先检查本仓库本地可复现问题，不扩展到部署环境差异。
- 除非诊断明确需要，否则不先改业务代码。

## 执行顺序

1. 审查 `onekey-tasks.yaml` 的 `before_start` 链路。
2. 直接运行 `build-workspace` 对应命令并记录耗时。
3. 使用 `onekey-runtime` 复现并对齐日志。
4. 检查 `Cargo.toml`、workspace 结构、构建脚本和目标目录状态。
5. 总结根因、影响面和优化建议。

## 预期产出

- 一份构建卡顿根因说明。
- 一组按优先级排序的处理建议。
- 如需改动配置或代码，再进入后续实现流程。
