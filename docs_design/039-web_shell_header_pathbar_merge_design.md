# Web Shell Header 与 PathBar Card 合并设计

## 1. 设计目标

本设计用于将 `web-ui` 顶部两个连续卡片——`shell-header` 与 `PathBar`——合并为一个统一 top bar 容器，在减少视觉碎片的同时，保留原有交互职责分层和响应式稳定性。

核心目标：

- 合并顶部卡片外壳，减少重复阴影、边框和留白；
- 保留品牌/会话区与导航/过滤区的逻辑边界；
- 避免把所有控件压成单行导致响应式退化；
- 最小化对导航、鉴权、搜索与过滤逻辑的侵入。

## 2. 推荐结构

### 2.1 单卡片、双分区

推荐结构为一个统一的 `shell-topbar` 卡片，内部包含两个逻辑分区：

- `shell-topbar-main`
  - logo
  - wordmark
  - session copy
  - tasks / settings / logout
- `shell-topbar-nav`
  - `PathBar` 嵌入内容
  - home / up
  - breadcrumbs / path input
  - copy / advanced search
  - directory filter

即：**合并外壳，不强行合并成单行。**

## 3. 组件边界设计

### 3.1 `AppShell`

`AppShell` 继续作为壳层组件，但顶部区域从单一 `shell-header` 扩展为统一 top bar 容器：

- 承载 `shell-topbar-main`
- 承载嵌入式 `shell-topbar-nav`
- 继续承载 `ToastStack` 与 `TooltipHost`

### 3.2 `MainWorkspace`

`MainWorkspace` 不再负责渲染 `PathBar`，只保留主工作区内容：

- `FilesPanel`

这样可避免“顶部合并后，路径栏仍留在 workspace 内”的结构割裂。

### 3.3 `PathBar`

`PathBar` 不应再强绑定“独立卡片”语义，推荐改造成以下两种方案之一：

#### 方案 A：拆出 `PathBarBody`

- `PathBarBody.vue`
  - 只负责路径导航主体内容；
- `PathBar.vue`
  - 仅作为保留兼容或独立卡片包装层；
- `AppShell` / `ShellTopBar`
  - 直接引用 `PathBarBody` 作为嵌入式导航区。

优点：

- 外壳与内容职责最清晰；
- 嵌入式与独立式场景都好维护；
- 后续若还要在其他地方复用路径区，扩展最自然。

#### 方案 B：为 `PathBar` 增加 `variant`

- `variant="standalone"`：保留当前卡片模式；
- `variant="embedded"`：去掉外层卡片，仅渲染内部内容。

优点是改动面更小；缺点是 `PathBar` 模板会同时承担两种外壳职责，长期可维护性略弱。

**推荐优先考虑方案 A。**

## 4. 样式设计

### 4.1 顶部统一卡片

新增统一顶部容器样式，例如：

- `.shell-topbar`
  - 复用 `panel-card` 的背景、边框、圆角和阴影；
  - 作为唯一顶部卡片；
- `.shell-topbar-main`
  - 对应原 `shell-header` 主摘要区；
- `.shell-topbar-nav`
  - 对应原 `PathBar` 内容区；
  - 使用细分割线或轻量 `padding-top` 区分层级，而不是再套第二层卡片。

### 4.2 `PathBar` 嵌入态

嵌入态下：

- 去掉 `.panel-card.pathbar-card` 外壳；
- 保留 `pathbar-shell` 作为内部交互表面；
- 若需要，可让 `pathbar-shell` 背景更轻、圆角略收敛，以体现“卡片中的导航带”而不是“卡片中的卡片”。

### 4.3 间距关系

合并后建议：

- `app-shell-frame` 仍保留顶部与主内容之间的主间距；
- 顶部卡片内部使用两段式间距：
  - 主摘要区 `padding`
  - 导航区 `padding-top` / `border-top`
- 避免顶部摘要区与路径区之间完全无分隔，否则层级会糊在一起。

## 5. 响应式设计

### 5.1 桌面宽度

桌面宽度下：

- `shell-topbar-main` 保持品牌在左、会话区在右；
- `shell-topbar-nav` 独占下一行，给 `PathBar` 足够横向空间；
- 目录过滤框保持可见，不与 session 区抢同一行。

### 5.2 中等宽度

中等宽度下：

- 顶部主摘要区允许换行；
- `shell-topbar-nav` 内部继续允许 `PathBar` 原有 wrap / scroll 策略；
- directory filter 可降到下一行或占满整行，不强求与 breadcrumbs 并排。

### 5.3 小屏宽度

小屏下：

- 顶部主摘要区和导航区继续保留两段式结构；
- session actions 保持右对齐或在必要时换到下一行；
- `PathInput`、`Breadcrumbs`、过滤框优先保证可输入和可点击，而不是追求一屏塞满所有控件。

## 6. 取舍说明

### 6.1 不推荐“一行塞完”

虽然把 logo、session、breadcrumbs、搜索、过滤全部塞进一行看起来“更像真正合并”，但这会显著提高响应式复杂度，并让中间宽度下的体验恶化。

因此本次推荐的“合并”定义为：

- **统一外壳**
- **统一顶部语义**
- **内部保留双分区**

而不是简单追求“同一行”。

### 6.2 不改动状态归属

- `auth` 状态仍由 `useAuth()` / 相关 store 驱动；
- `tasks` 状态仍由任务 store 驱动；
- `navigation` / `files` 逻辑仍由 `PathBar` 相关 store 与 composable 驱动。

本次只调整结构与样式挂载点，不重新发明状态模型。

## 7. 验收标准

- 顶部仅保留一个统一卡片容器；
- `PathBar` 嵌入顶部后不再重复渲染卡片外壳；
- `MainWorkspace` 不再承担顶部路径栏职责；
- 桌面、中等宽度和小屏下都能维持清晰的上下分区与交互可用性；
- `PathBar` 的编辑态、面包屑跳转、复制、高级搜索、目录过滤不回退；
- `Tasks`、`Settings`、`Logout`、登录态展示不回退；
- 后续实现阶段完成后，`npm run typecheck`、`npm run build`、`npm run test` 通过；
- 完成默认 `code-review` 并将结论保存到 `docs_issue/`。
