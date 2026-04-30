# T69: 任务面板、事件流、测试与遗留清理

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run test`
  - `cd web-ui && npm run build`
  - `cargo test --workspace`

## 目标

补齐迁移后的任务展示、事件更新、测试覆盖，并清理主要遗留模型依赖。

## 前置依赖

- `docs_dev/064-frontend_resource_store_and_unified_tree.md`
- `docs_dev/065-frontend_virtual_navigation_and_url_migration.md`
- `docs_dev/066-virtual_fs_adapter_and_file_operations.md`
- `docs_dev/067-cross_agent_task_and_transfer_mvp.md`
- `docs_dev/068-permission_readonly_capability_integration.md`

## 交付物

- Tasks Panel 升级
- 事件流接入新模型
- 关键状态与工具函数测试
- 主要 legacy 状态清理清单

## 建议改动文件

- `src/stores/tasks.ts`
- `src/composables/useTaskEvents.ts`
- `src/ws/events.ts`
- `src/components/tasks/*`
- `src/stores/navigation.test.ts`
- 新增：`src/lib/virtual-path.test.ts`
- 新增：`src/stores/resources.test.ts`

## 实施步骤

1. 任务模型补充：
   - `source_agent_id`
   - `target_agent_id`
   - `source_virtual_paths`
   - `target_virtual_path`
   - `bytes_done`
   - `bytes_total`
2. Tasks Panel UI 升级，展示跨 agent 任务语义
3. `useTaskEvents` 接入：
   - `task.status.changed`
   - `transfer.progress`
   - `agent.status.changed`
4. 为以下内容补测试：
   - `virtual_path` 解析
   - URL 兼容迁移
   - resources store 映射
   - 任务状态更新
5. 清理明显遗留：
   - 页面主逻辑对 `selectedAgentId + currentPath` 的强依赖
   - 直接暴露旧 API 的调用点

## 验收标准

- Tasks Panel 可清楚展示跨 agent 任务来源、目标、进度、错误
- 关键路径有基础测试覆盖
- 新模型已成为主路径，旧模型仅保留兼容角色

## 风险提示

- 遗留清理不要一次做过头，优先清主链路，边测边收敛

## 建议 PR 范围

- 任务面板升级 + 事件接入 + 测试补齐 + 小规模清理
