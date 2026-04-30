# T64: 前端资源目录 Store 与统一树

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run test`
  - `cd web-ui && npm run build`

## 目标

把左侧树从“当前 agent 的 roots”升级为“所有 agent + managed roots”的统一树。

## 前置依赖

- `docs_dev/062-freeze_domain_and_virtual_path.md`
- `docs_dev/063-server_managed_roots_and_agents_api.md`

## 交付物

- `src/stores/resources.ts`
- 统一树节点模型
- TreeView 新数据源
- 在线/离线、只读状态展示

## 建议改动文件

- 新增：`src/stores/resources.ts`
- 新增：`src/types/resources.ts`
- 新增：`src/lib/resource-mappers.ts`
- `src/components/tree-view/TreeView.vue`
- `src/components/tree-view/TreeViewNode.vue`
- `src/components/tree-view/TreeViewPanel.vue`
- `src/components/shell/AppShell.vue`

## 实施步骤

1. 新增资源 store，维护：
   - `agents`
   - `managedRoots`
   - `rootMap`
   - `agentStatusMap`
2. 定义统一树节点类型：
   - `agent`
   - `managed_root`
   - `directory`
3. 改造 TreeView 数据源，不再依赖当前 `selectedAgent` 的 `root_dirs`
4. 在 agent 节点展示在线/离线状态
5. 在 root 节点展示只读标记
6. 暂时保留顶部 agent 选择器，但降级为“聚焦当前 agent”

## UI 要求

- 无选中 agent 时也能看到所有 agent
- 离线 agent 保持可见，但目录展开能力可禁用
- root 名称优先展示 `display_name`，必要时显示 `alias`

## 验收标准

- 左侧树可同时展示多个 agent
- 每个 agent 下可展示多个 managed roots
- 当前树不再直接依赖旧 `selectedAgent.root_dirs`
- 不破坏现有文件面板基础显示

## 风险提示

- TreeView 重构容易影响展开缓存和选中态，先改数据源，少改交互

## 建议 PR 范围

- `resources store` + TreeView 数据源重构
