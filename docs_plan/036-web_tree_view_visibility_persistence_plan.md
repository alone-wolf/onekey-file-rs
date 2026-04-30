# Web Tree View 显示状态持久化规划

## 1. 背景

当前 `Tree View` 左栏显隐状态仅保存在 `web-ui/src/stores/ui.ts` 的内存状态中。页面刷新或重新打开后，左栏总会回到默认显示态，无法保留用户上一次的使用习惯。

## 2. 目标

- 将 `Tree View` 左栏显隐状态持久化到 `localStorage`；
- 首次进入时仍保持当前默认显示行为；
- 刷新页面后沿用用户最近一次的显隐选择；
- 不影响现有 `Preview Panel` 偏好存储和 `ActionBar` 切换交互。

## 3. 范围

### 3.1 本次纳入

- 记录用户本次追加改进意见到 `docs_issue/`；
- 扩展 `web-ui/src/stores/preferences.ts` 的持久化字段；
- 让 `web-ui/src/stores/ui.ts` 从偏好 store 初始化 `Tree View` 显隐状态；
- 在切换 `Tree View` 时同步写回偏好 store；
- 补充本次 `plan / design / dev / issue` 文档；
- 执行前端类型检查、单测与构建验证。

### 3.2 本次不纳入

- 不持久化树节点展开/收起状态；
- 不调整 `Tree View` 的布局样式和按钮文案；
- 不改动 `directoryExpanded` 的树节点缓存逻辑；
- 不新增跨页面同步需求。

## 4. 实施顺序

1. 先记录用户本次追加意见到 `docs_issue/`；
2. 再复用现有 `preferences store` 的 `localStorage` 模式定义持久化字段；
3. 让 `ui store` 使用偏好值初始化并在切换时回写；
4. 补充或更新前端测试覆盖持久化行为；
5. 执行 `cd web-ui && npm run test && npm run typecheck && npm run build`；
6. 最后完成静态审查并记录到 `docs_issue/`。

## 5. 依赖关系

- 依赖 `web-ui/src/stores/preferences.ts` 作为统一的前端偏好持久化入口；
- 依赖 `web-ui/src/stores/ui.ts` 中 `treeViewPanelVisible` 与 `toggleTreeViewPanel()` 的现有显隐逻辑；
- 依赖 `ActionBar` 与 `SidebarPanels` 已接入 `ui.treeViewPanelVisible` 的现状，无需额外改动组件交互层。

## 6. 验收口径

- 首次打开页面时 `Tree View` 默认可见；
- 用户隐藏 `Tree View` 后刷新页面，左栏保持隐藏；
- 用户重新显示 `Tree View` 后刷新页面，左栏保持显示；
- `cd web-ui && npm run test` 通过；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
