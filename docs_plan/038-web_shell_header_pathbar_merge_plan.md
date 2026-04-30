# Web Shell Header 与 PathBar Card 合并规划

## 1. 背景

当前 `web-ui` 顶部存在两层连续堆叠的壳层卡片：

- `AppShell` 负责渲染品牌、会话状态、任务入口、设置与退出等 `shell-header`；
- `MainWorkspace` 在其下方继续渲染独立的 `PathBar` 卡片。

这导致顶部区域出现重复的边框、阴影、圆角和间距。品牌上下文与当前路径上下文被切成两个独立块，既增加纵向占用，也削弱了“当前正在浏览哪个位置”的整体感。

## 2. 目标

- 将 `shell-header` 与 `PathBar` 外层卡片合并为一个统一 top bar；
- 保持品牌/会话操作与路径导航/搜索过滤的职责分区；
- 减少顶部重复装饰层，压缩纵向空间占用；
- 不改变既有导航状态、鉴权状态和搜索/过滤行为；
- 为后续实现提供清晰的结构拆分、样式策略和回归范围。

## 3. 范围

### 3.1 本次纳入

- 记录本次用户需求到 `docs_issue/`；
- 规划统一顶部容器的结构与布局策略；
- 规划 `PathBar` 从“独立卡片”改为“可嵌入内容”的方式；
- 规划 `AppShell`、`MainWorkspace`、`PathBar` 的职责调整；
- 规划响应式断点下的顶部区域换行与堆叠行为；
- 补充本次 `plan / design / dev` 文档。

### 3.2 本次不纳入

- 本次仅做方案规划，不直接进入代码实现；
- 不同时改造 `ActionBar` 与 `FilesPanel` 的整体位置；
- 不引入新的全局导航模式或新的状态 store；
- 不在本轮强制推广到登录页与加载页；
- 不修改 `PathBar` 的路径语义、提交规则与历史逻辑。

## 4. 核心思路

### 4.1 合并的是“卡片外壳”，不是“逻辑状态”

- `shell header` 继续负责品牌、会话、任务、设置、退出等壳层级操作；
- `PathBar` 继续负责路径导航、面包屑、路径编辑、高级搜索、目录过滤；
- 合并目标是外层视觉容器与布局层，不是把所有逻辑硬塞进一个组件或一个 store。

### 4.2 推荐采用“单卡片、双分区”方案

推荐将顶部改为一个统一卡片，但内部保留两段：

1. 顶部主摘要区
   - logo / wordmark
   - 当前登录态
   - tasks / settings / logout
2. 导航工作区
   - home / up
   - breadcrumbs / path input
   - copy / advanced search
   - directory filter

这样既能完成“合并卡片”，又不会把所有控件硬挤进同一行。

## 5. 实施顺序

1. 先在 `docs_design/` 明确统一 top bar 的结构、嵌入方式与响应式策略；
2. 再在 `docs_dev/` 固化改动文件、实施步骤、联调点与验证口径；
3. 进入代码阶段时，先调整 `AppShell` 与 `MainWorkspace` 的结构；
4. 再让 `PathBar` 支持嵌入统一 top bar，而不再强依赖独立卡片；
5. 最后收口样式、断点、回归验证与默认一次 `code-review`。

## 6. 依赖关系

- 依赖 `web-ui/src/components/shell/AppShell.vue` 作为顶部壳层容器；
- 依赖 `web-ui/src/components/shell/MainWorkspace.vue` 当前承载 `PathBar` 的位置；
- 依赖 `web-ui/src/components/pathbar/PathBar.vue` 当前自带卡片外壳的实现方式；
- 依赖 `web-ui/src/styles/layout.css` 中 `app-shell-frame`、`shell-content`、`workspace-column` 的层级关系；
- 依赖 `web-ui/src/styles/components.css` 中 `shell-header`、`pathbar-card`、`pathbar-shell` 的当前样式职责。

## 7. 风险与关注点

- 若把所有控件强行压到一行，桌面中等宽度下容易导致过滤输入被压缩、按钮拥挤；
- 若 `PathBar` 仍保留独立卡片外壳，会出现“视觉上像合并，代码上仍是双壳层”的半收敛状态；
- 若同时重构过多组件，容易让 `AppShell`、`MainWorkspace`、`PathBar` 的职责边界变得模糊；
- 响应式下需要兼顾品牌信息、session 信息和路径编辑态的最小可用宽度；
- 需要防止 `PathInput`、`Breadcrumbs`、`DirectoryFilterInput` 在嵌入场景下焦点样式退化。

## 8. 验收口径

- 顶部最终呈现为单一卡片容器；
- `shell-header` 与 `PathBar` 不再表现为两个独立卡片；
- 桌面端下品牌区与路径区层级清晰且不拥挤；
- 中等宽度与小屏宽度下换行、堆叠和按钮布局稳定；
- `PathBar` 的编辑、提交、复制、高级搜索与过滤行为不回退；
- 后续实现阶段完成后，`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并把审查结论写入 `docs_issue/`。
