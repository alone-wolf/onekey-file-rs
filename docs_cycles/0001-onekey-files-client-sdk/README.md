# onekey-files Client SDK Cycle

## 目标摘要

- 为 `onekey-files` 建立一轮独立的 Rust Client SDK 流程闭环。
- 本轮聚焦 SDK 的 plan、design、dev 文档沉淀，为后续 `code` 阶段实现 `onekey-files-sdk` crate 提供依据。

## 当前状态

- `developing`

## 范围说明

- 包含：
  - Rust Client SDK 的范围规划、模块设计、开发任务包与验证策略。
  - HTTP API、事件流、virtual path、virtual fs、高低层 API 边界设计。
- 不包含：
  - 本轮尚未进入实际代码实现。
  - 本轮尚未生成 `docs_issue/` 文档。

## 文档拆分说明

- 当前 cycle 每类文档各 1 份，未做进一步拆分。
- 建议阅读顺序：`docs_plan` -> `docs_design` -> `docs_dev`。
- `docs_issue` 当前为 skip，原因是尚未进入 `code` 与 `issue` 阶段。

## 文档索引

- `docs_plan/`
  - `docs_plan/001-rust_sdk_for_onekey_files_client_plan.md`
- `docs_design/`
  - `docs_design/001-rust_sdk_for_onekey_files_client_design.md`
- `docs_dev/`
  - `docs_dev/001-rust_sdk_for_onekey_files_client_task_pack.md`
- `docs_issue/`
  - `skip`: 当前仅完成 `plan -> design -> dev`，尚未进入代码实现与静态 code-review。
  - 适用前提：仅当本 cycle 仍处于 `code` 前阶段时可跳过独立 `docs_issue` 文档。
  - 复用说明：当前未复用其他 cycle 或既有 issue 文档结论；待进入 `issue` 阶段后在本目录新增独立 issue 文档。

## 依赖与风险

- 依赖当前 `onekey-files-server` API 与 `onekey-files-common` 协议模型保持稳定。
- 若后续 server API 或 virtual path 规则变化，需同步更新本 cycle 文档与实现计划。

## 后续动作

- 按本 cycle 文档进入 `code` 阶段，实现 `crates/sdk`。
- 代码完成后进入 `issue` 阶段，并在 `docs_issue/` 中记录静态审查结果。
