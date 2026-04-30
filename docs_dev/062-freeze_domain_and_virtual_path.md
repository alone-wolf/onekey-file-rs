# T62: 冻结领域模型与虚拟路径规则

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run test`
  - `cargo test --workspace`

## 目标

在正式改代码前，先冻结 `Agent`、`ManagedRoot`、`VirtualPath`、`FileTask` 的最小语义，避免前后端并行开发时反复返工。

## 前置依赖

- `docs_design/017-agent_distributed_file_source_design.md`

## 交付物

- 统一的前后端字段清单
- `virtual_path` 格式与解析规则
- `agent + path <-> virtual_path` 兼容映射规则
- 错误码补充清单

## 建议改动文件

- `docs_design/017-agent_distributed_file_source_design.md`
- `docs_plan/011-agent_distributed_file_source_domain_model.md`
- `docs_plan/012-agent_distributed_file_source_api.md`
- 新增：`src/types/resources.ts`
- 新增：`src/lib/virtual-path.ts`

## 实施步骤

1. 确认 `virtual_path` 固定格式为 `/agents/{agent_id}/{root_alias}/...`
2. 明确 `ManagedRoot` 最小字段：`root_id`、`agent_id`、`alias`、`display_name`、`virtual_path_prefix`、`readonly`、`visible`
3. 明确 `FileTask` 最小字段：`task_id`、`task_type`、`status`、`source_virtual_paths`、`target_virtual_path`
4. 设计 `virtual_path` 解析函数输入输出
5. 设计 legacy adapter 输入输出：`agent_id + path -> virtual_path`
6. 列出必需错误码：`ROOT_NOT_FOUND`、`VIRTUAL_PATH_INVALID`、`VIRTUAL_PATH_OUT_OF_SCOPE`

## 建议接口/类型草案

- `ManagedRoot`
- `ResourceAgent`
- `VirtualPathLocation`
- `VirtualPathParseResult`
- `FileTaskSummary`

## 验收标准

- 前后端对 `virtual_path` 的格式没有歧义
- `ManagedRoot` 最小字段被明确并稳定
- 可以写出不依赖具体后端实现的 `virtual-path` 工具函数签名
- 兼容映射规则足够支撑下一阶段开发

## 风险提示

- 如果这一阶段没有冻结好，后续 `resources store`、`virtual-fs adapter`、服务端 API 会一起返工

## 建议 PR 范围

- 文档 + 类型定义 + 路径工具函数空实现或基础实现
