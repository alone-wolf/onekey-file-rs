# onekey-runtime `build-workspace` 卡顿诊断任务包

## 任务目标

完成一次面向本地开发启动链路的诊断，确认 `build-workspace` 长时间停留的真实原因。

## 执行步骤

1. 读取 `onekey-tasks.yaml`，确认 `server` 的 `before_start` 依赖链。
2. 直接执行 `cargo build --workspace`，记录耗时和关键输出。
3. 使用 `onekey-runtime` 启动项目，确认运行时展示到的阶段与真实编译阶段是否一致。
4. 检查是否存在：
   - workspace 首轮全量编译
   - `cargo` 文件锁等待
   - 构建目标范围过大
   - 重复构建 `server` / `agent`
5. 形成结论与建议。

## 验证方式

- 对比直接命令与 `onekey-runtime` 的耗时。
- 对比首轮启动与二次启动的耗时变化。
- 必要时检查是否存在其他 `cargo` 进程占用构建目录。

## 回归检查项

- 不改业务代码时，不影响现有启动方式。
- 若后续需要收缩构建范围，应确保 `server` / `agent` 二进制仍能被正确生成。
