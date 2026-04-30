# 编译速度优化审计设计

## 设计原则

- 先量化再建议：以 cargo 输出、Cargo 配置和源码证据为主，避免凭印象替换依赖。
- 高收益优先：重复依赖、`full` feature、native/proc-macro 依赖和 dev profile 缺口优先级高于大规模重构。
- 低风险交付：本轮只产出问题定位与建议，不直接进行依赖替换、crate 拆分或 API 重构。

## 检查模型

### 编译热点

- `cargo build --timings` 用于定位慢 crate 和串行阻塞。
- 若 HTML 难以自动解析，则结合终端输出和 `target/cargo-timings` 产物记录可人工复核路径。

### 依赖热点

- `cargo tree --duplicate` 检查重复版本。
- `cargo tree` 结合脚本/文本处理计算深度超过 5 的路径。
- 根与成员 `Cargo.toml` 检查 features 是否过宽，特别是 `full`、默认 features、重型依赖。

### 代码热点

- 用静态搜索定位高风险结构：
  - `impl Trait`、泛型函数/结构体、复杂 trait bound。
  - `macro_rules!` 和派生宏密集区域。
  - `async_trait`、`thiserror`、`serde` 派生等 proc-macro 入口。

## 验收标准

- 生成一份 `docs_issue/` 编译速度审计问题文档。
- 文档包含命令执行结果、已确认问题、潜在问题、建议优先级和后续行动。
- 最终回复只列出与 checklist 对应的问题所在，并标明未能验证的项目。

