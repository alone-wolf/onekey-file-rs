# T22: Web 统一路径栏骨架与结构合并

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `node --check web/static/app.js`

## 目标

把当前页面中长期并列存在的“Current Path 输入区”和“面包屑栏”收敛为同一个 `PathBar` 组件骨架，为后续编辑态、快捷键、错误态和响应式适配提供统一承载区域。

## 依赖

- `013-web_navigation_and_context.md`
- `021-web_navigation_entrypoint_unification.md`
- `006-web_path_bar_interaction.md`

## 范围

- 调整顶部信息架构，合并路径输入区与面包屑区。
- 在前端状态中引入 `PathBar` 的基础模式状态。
- 重构路径栏渲染入口，使其能在同一块区域渲染展示态或编辑态。
- 保留现有 `navigateToPath()` / `openPath()` 导航通路，不新增第二套路径跳转逻辑。

## 建议改动

- `web/static/index.html`
- `web/static/app.js`
- `web/static/style.css`

建议抽象：

- `renderPathBar()`
- `renderPathBarDisplay()`
- `renderPathBarEdit()`
- `enterPathBarEditMode()`
- `exitPathBarEditMode()`

## 关键要求

- 路径栏必须成为唯一主路径导航区域。
- 默认渲染为展示态，而不是文本输入框常驻。
- 现有 `currentPathLabel` 如继续保留，只能作为辅助上下文，不再承担主导航职责。
- 结构改造后，已有目录切换、面包屑跳转和历史写入逻辑不能被破坏。

## 交付物

- 可渲染统一路径栏的页面结构。
- `PathBar` 的基础状态模型。
- 展示态与编辑态的初步渲染切换骨架。

## 验收标准

- 页面中不再长期并列出现“Current Path 输入框”和“面包屑栏”两套主路径入口。
- 默认状态下，用户看到的是统一路径栏展示态。
- 路径栏结构已具备后续接入编辑态逻辑的稳定挂载点。

## 非目标

- 不在本任务中完成完整的编辑态键盘交互。
- 不在本任务中完成错误提示、快捷键或移动端适配收口。
