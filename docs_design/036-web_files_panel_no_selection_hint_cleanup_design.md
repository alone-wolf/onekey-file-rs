# Web Files Panel No Selection 文案精简设计

## 1. 设计目标

本次设计只清理底部状态栏中的空选中态说明文案，让状态栏保留“数量”和“已选数量”两类高价值信息。

## 2. 状态文案规则

调整后的 `selectionSummary` 规则如下：

- `Home View`：`N items`
- 目录/搜索视图且未选中：`N items`
- 目录/搜索视图且已选中：`N items • M selected`

## 3. 实现方案

在 `web-ui/src/components/files/FilesPanel.vue` 中：

- 保留 `selectionSummary`；
- 将 `selectedCount === 0` 分支改为返回 `${itemCount} items`；
- 保留 `selectedCount > 0` 分支，继续返回 `${itemCount} items • ${selectedCount} selected`。

## 4. 边界与取舍

- 不隐藏状态栏，避免再次误删选择指示器；
- 不修改 `selected` 文案，因为用户只指出 `No selection` 啰嗦；
- 不触碰 `FilesTable` 的选择交互。

## 5. 验收标准

- 空选中态不再包含 `No selection`；
- 有选中项时仍能看到选中数量；
- `Home View` 文案保持为单纯数量；
- `npm run typecheck` 与 `npm run build` 通过。
