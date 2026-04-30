# Web Files Panel No Selection 文案精简规划

## 1. 背景

`Files Panel` 底部状态栏目前在空选中态显示 `N items • No selection`。在已保留状态栏的前提下，`No selection` 对用户来说仍偏说明性，信息密度较低。

## 2. 目标

- 保留底部状态栏；
- 空选中态只显示项目数量；
- 有选中项时继续显示选中数量；
- 不影响 `Home View`、搜索头部、文件选择行为。

## 3. 范围

### 3.1 本次纳入

- 调整 `web-ui/src/components/files/FilesPanel.vue` 的 `selectionSummary`；
- 补充本次 `plan / design / dev / issue` 文档；
- 运行前端类型检查与构建验证。

### 3.2 本次不纳入

- 不调整底部状态栏样式；
- 不改动文件选择状态管理；
- 不调整 `selected` 文案；
- 不新增组件测试。

## 4. 实施顺序

1. 记录用户追加意见到 `docs_issue/`；
2. 沉淀 `plan / design / dev` 文档；
3. 修改 `selectionSummary` 的空选中态文案；
4. 执行前端验证；
5. 落盘静态审查记录。

## 5. 验收口径

- 空选中态显示 `N items`；
- 选中态显示 `N items • M selected`；
- `Home View` 显示 `N items`；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
