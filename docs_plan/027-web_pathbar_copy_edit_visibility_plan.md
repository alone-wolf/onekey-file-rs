# Web PathBar Copy/Edit 按钮可见性规划

## 1. 背景

当前 `web-ui` 的 `PathBar` 右侧同时展示 `Copy`、`Edit` 与 `Advanced Search` 操作。

本次需求希望简化路径栏右侧操作：

- 彻底删除独立的 `Edit` 按钮；
- `Copy` 按钮只在路径栏编辑模式下显示。

展示态仍可通过点击面包屑轨道进入编辑态，因此删除独立 `Edit` 按钮不应移除路径编辑能力。

## 2. 目标

- 展示态右侧不再出现 `Edit` 按钮；
- 展示态右侧不再出现 `Copy` 按钮；
- 编辑态右侧显示 `Copy` 按钮；
- `Advanced Search` 保持现有显示与禁用规则；
- 路径栏提交、取消、失焦退出、面包屑导航行为不回退。

## 3. 范围

### 3.1 本次纳入

- 调整 `PathBar` 右侧按钮渲染条件；
- 移除 `Edit` 按钮入口；
- 保留面包屑区域点击进入编辑模式；
- 确保编辑态 `Copy` 按钮可点击，不被输入框失焦逻辑提前卸载；
- 补充类型检查或构建验证。

### 3.2 本次不纳入

- 不修改路径复制内容，仍复制当前已提交路径；
- 不调整 `Advanced Search` 的显示位置与禁用规则；
- 不新增路径栏快捷键；
- 不改后端、文件操作或导航 URL 模型。

## 4. 实施顺序

1. 先梳理 `PathBar` 的展示态与编辑态渲染条件；
2. 再调整按钮显示逻辑，移除独立 `Edit` 按钮；
3. 再检查编辑态按钮点击与输入框 blur 的交互顺序；
4. 最后运行前端类型检查验证。

## 5. 依赖关系

- 依赖现有 `web-ui/src/stores/navigation.ts` 的 `mode`、`enterPathBarEditMode()`、`exitPathBarEditMode()` 与 `copyCurrentPath()`；
- 依赖现有 `Breadcrumbs` 组件的 `edit` 事件入口；
- 依赖现有 `TooltipAnchor` 与 `ActionIcon` 组件。

## 6. 验收口径

- 非编辑态 `PathBar` 右侧没有 `Copy` 与 `Edit` 按钮；
- 点击面包屑轨道仍可进入编辑态；
- 编辑态 `PathBar` 右侧出现 `Copy` 按钮；
- 点击编辑态 `Copy` 能触发复制，不因输入框 blur 而提前消失；
- `Advanced Search` 保持现有行为。
