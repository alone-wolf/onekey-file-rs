# 编译速度优化审计计划

## 目标

- 按用户提供的 Rust 编译速度优化 checklist 对当前 workspace 做一次可复现检查。
- 优先识别高收益问题：最慢 crate、重复依赖、过宽 feature、重型依赖、proc-macro/native 依赖、dev profile 配置缺口。
- 本轮以“列出问题所在”为主，不直接替换依赖或重构代码，避免在未确认收益和风险前引入行为变化。

## 范围

- Rust workspace：根 `Cargo.toml`、`Cargo.lock`、`crates/agent`、`crates/common`、`crates/server`。
- 编译与依赖命令：`cargo build --timings`、`cargo tree --duplicate`、必要的 `cargo metadata/tree` 派生检查。
- 静态检查：Cargo features、profile 配置、依赖类型、源码中的泛型/trait/macro 使用热点。

## 阶段拆分

1. 建立审计基线：确认 workspace 成员、profile、依赖声明和现有文档编号。
2. 执行编译分析：生成 cargo timings，提取慢 crate 与关键路径信号。
3. 执行依赖分析：检查重复版本、依赖树深度、重型/proc-macro/native 依赖。
4. 执行代码结构抽样：定位泛型、trait bound、宏使用和可拆分边界。
5. 汇总问题：将发现按 checklist、影响和建议沉淀到 `docs_issue/`。

## 实施顺序

1. 先补充本次 `plan/design/dev` 文档。
2. 再运行 cargo 分析命令与静态搜索命令。
3. 最后输出审计问题清单，不在本轮修改业务代码。

