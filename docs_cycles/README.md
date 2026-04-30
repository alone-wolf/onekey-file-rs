# docs_cycles Index

## 总览

- 当前共 1 个 cycle，按序号顺序管理 `onekey-files` 的流程闭环文档。
- 建议先阅读本索引，再进入目标 cycle 的 `README.md` 查看范围、状态与文档入口。

## Cycle 列表

- `0001-onekey-files-client-sdk`
  - 标题：Rust Client SDK
  - 目标摘要：为 `onekey-files` 建立 Rust Client SDK 的 `plan -> design -> dev -> code -> issue` 闭环基础文档。
  - 当前状态：`developing`
  - 范围边界：聚焦 SDK 规划、设计与开发执行说明；尚未进入代码实现与 issue 审查。
  - 路径：`docs_cycles/0001-onekey-files-client-sdk/README.md`

## 依赖与阅读建议

- `0001-onekey-files-client-sdk` 当前是首个 cycle，没有上游 cycle 依赖。
- 后续若 SDK 实现继续沿用当前方案，应优先复用 `0001-onekey-files-client-sdk`，而不是新建重复 cycle。
- 若未来出现新的完整迭代，例如 SDK 大版本重构或协议兼容策略调整，再新增下一个四位序号 cycle。
