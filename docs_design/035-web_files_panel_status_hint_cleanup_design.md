# Web Files Panel 底部说明文案清理设计

## 1. 设计目标

本次设计聚焦于保留 `Files Panel` 底部状态指示器，但删除说明性后缀文案，不引入新的替代组件，也不调整上层布局，只做一次局部收敛。

## 2. 现状分析

当前 `FilesPanel` 在主体内容下方存在一个状态摘要区域，需求纠偏后应恢复为：

- 一个 `.files-panel-status` 容器；
- 一个基于 `selectionSummary` 计算出的 `panel-meta` 文案。

该摘要承载项目数量、选择数量和 `Home View` 提示；其中数量与选择状态仍有保留价值，但 `Double-click to open` 这类介绍性提示价值较低。

## 3. 方案设计

### 3.1 组件层

在 `web-ui/src/components/files/FilesPanel.vue` 中：

- 保留并调整 `selectionSummary` 计算属性；
- 恢复模板底部 `.files-panel-status` 区块；
- `Home View` 分支返回 `${itemCount} items`；
- 目录/搜索视图分支继续返回数量与选择状态；
- 保留 `searchSummary`，因为它服务于搜索模式顶部结果头部，不属于本次清理范围。

### 3.2 样式层

在 `web-ui/src/styles/components.css` 中：

- 恢复 `.files-panel-status` 样式；
- 不新增额外装饰样式，沿用原有轻量底部状态区布局。

## 4. 交互与影响

- 文件选择逻辑保持不变，底部继续展示选中数量；
- `Home View` 仍可通过双击打开项目，但底部不再给出额外教学提示；
- 搜索模式顶部的 `Search Results` 摘要与耗时信息保持不变。

## 5. 取舍说明

- 选择“保留状态栏，仅裁掉说明性后缀”，因为用户仍需要数量/选择指示；
- 不把状态摘要迁移到其他区域：用户诉求只是移除介绍性文案，本次应做最小实现；
- 不触碰 store 或表格选择状态：避免把纯展示性调整扩大成行为变更。

## 6. 验收标准

- `Files Panel` 底部继续渲染状态指示器；
- `Home View` 不再渲染 `Double-click to open` 等说明性文案；
- 相关状态逻辑与样式已恢复且与当前需求一致；
- 搜索结果头部功能不受影响；
- `npm run typecheck` 与 `npm run build` 通过。
