# 编译速度优化审计开发执行说明

## 任务包

1. 准备阶段
   - 确认 workspace 成员和已有文档编号。
   - 新增本次审计的 `plan/design/dev` 文档。
2. 编译阶段
   - 执行 `cargo build --timings`。
   - 记录成功/失败状态、耗时和 timings 产物位置。
3. 依赖阶段
   - 执行 `cargo tree --duplicate`。
   - 检查依赖树深度、重复版本、重型 crate、native crate 和 proc-macro crate。
4. 配置阶段
   - 检查 `[profile.dev]`、LTO、debug info、incremental、workspace 级依赖 features。
5. 代码阶段
   - 静态搜索泛型、trait bound、宏复杂度、公共 API 暴露面。
6. issue 阶段
   - 自动进行一次静态 code-review 式复核。
   - 将问题和建议写入 `docs_issue/`。

## 验证步骤

- `cargo build --timings`
- `cargo tree --duplicate`
- `cargo tree --workspace`
- `cargo metadata --no-deps --format-version 1`
- `rg` 静态搜索 Cargo 与源码热点

## 回归检查项

- 不修改业务代码，不引入编译行为变化。
- 若后续执行优化修改，必须重新跑 `cargo build --timings` 或至少 `cargo check` 对比。
- 若依赖替换或 feature 精简涉及运行时行为，必须增加对应回归测试或手动验证说明。

