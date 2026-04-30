# Web Shell Flex 布局改造规划

## 1. 背景

当前 `web-ui` 的壳层布局在 `layout.css` 中混用了多处 `grid` 与局部 `flex`：

- `app-shell-frame` 使用 `grid` 组织 header 与内容区；
- `manager-layout` 使用 `grid` 组织左侧 `Tree View` 与右侧主工作区；
- `workspace-column` 使用 `grid` 组织 `PathBar` 与文件工作区；
- 主工作区内部再使用 `grid` 组织 `Files Panel` 与 `Preview Panel`。

现状问题是：壳层结构本质上都属于“一维主从布局”，但当前通过多层 `grid-template-columns / rows` 叠加实现，导致断点规则、面板显隐状态和区域伸缩约束交织在一起。其中最明显的表现就是：在非最大宽度档位中，隐藏 `Preview Panel` 后，`Files Panel` 没有自动向右充满，右侧仍保留一段空列。

本次希望借这个问题一起把 `web-ui` 的壳层布局统一收敛为 `flex` 模型：让 header / content、sidebar / workspace、pathbar / panel、files / preview 这些一维关系都回归 `flex`；而组件内部真正需要二维对齐的区域继续保留 `grid`。这样既能解决当前空列问题，也能降低壳层布局维护成本。

## 2. 目标

- 将 `web-ui` 壳层级布局从“多层 `grid` 主导”统一为“`flex` 主导”；
- 覆盖 `app-shell-frame`、`manager-layout`、`workspace-column`、`Files Panel` 工作区等主骨架容器；
- 保持 `Preview Panel` 显示时的固定侧栏语义，隐藏时让 `Files Panel` 自然占满剩余空间；
- 让断点样式只负责方向、宽度和堆叠方式，不再与显隐状态竞争同一个布局属性；
- 不改变 `ActionBar`、文件表格、预览内容区的既有交互；
- 不对组件内部真正适合 `grid` 的二维排版做一刀切替换；
- 为后续 `design / dev / code / issue` 阶段提供清晰边界与实施顺序。

## 3. 范围

### 3.1 本次纳入

- 调整 `web-ui/src/styles/layout.css` 中壳层主布局模型；
- 必要时调整 `web-ui/src/styles/components.css` 中 `files-panel`、`preview-panel` 的伸缩约束；
- 必要时调整与壳层耦合的 `sidebar-column`、`workspace-column` 等容器约束；
- 校验 header、左侧树、路径栏、文件区、预览区在不同断点下的伸缩与堆叠行为；
- 补充本次改造所需的 `plan / design / dev` 文档；
- 完成代码后执行一次默认 `code-review`，并把问题沉淀到 `docs_issue/`。

### 3.2 本次不纳入

- 不调整左侧 `Tree View` 栏的显隐逻辑；
- 不引入可拖拽分栏、用户自定义宽度或持久化宽度偏好；
- 不重构 `Files Panel`、`Preview Panel` 的内部内容结构；
- 不把 `web-ui` 全站所有 `grid` 全部替换为 `flex`；
- 不改动卡片网格、表单双列、键值对、树节点行等天然二维排版；
- 不额外扩展新的视觉 token 或主题能力。

## 4. 核心思路

### 4.1 布局职责拆分

改造后职责划分如下：

- `app-shell-frame` 负责“header + content”的纵向壳层分配；
- `manager-layout` 负责“sidebar + workspace”的横向壳层分配；
- `workspace-column` 负责“pathbar + panel workspace”的纵向分配；
- 文件工作区容器负责“横向并排 / 小屏纵向堆叠”；
- `Files Panel` 负责填充剩余空间；
- `Preview Panel` 负责占据固定宽度侧栏；
- 响应式断点只负责侧栏宽度和堆叠方式；
- 显隐状态只负责是否渲染 `Tree View` / `Preview Panel`，不再额外改写整套列或行定义。

### 4.2 预期收益

- 隐藏 `Preview Panel` 时，无需额外补丁类名即可让主区自动铺满；
- 中间断点不再存在“空白第二列”问题；
- 壳层布局代码更贴合“主内容 + 侧栏 / 顶栏 + 内容区”的语义，后续维护成本更低；
- 响应式规则与运行时状态解耦，减少覆盖顺序风险。

## 5. 实施顺序

1. 先在 `docs_design/` 明确 shell 级 `flex` 方案下各壳层容器的职责与断点行为；
2. 再在 `docs_dev/` 明确涉及文件、改动点、联调关注项与回归清单；
3. 然后修改 `layout.css` 与必要的组件样式，将壳层主骨架从 `grid` 切换到 `flex`；
4. 验证 `Tree View`、`Preview Panel` 显示/隐藏、不同断点宽度和小屏堆叠行为；
5. 最后执行一次默认 `code-review`，将静态审查结论写入 `docs_issue/`。

## 6. 依赖关系

- 依赖 `web-ui/src/components/files/FilesPanel.vue` 中 `Preview Panel` 的条件渲染结构；
- 依赖 `web-ui/src/components/shell/AppShell.vue`、`MainWorkspace.vue`、`SidebarPanels.vue` 的壳层结构；
- 依赖 `web-ui/src/styles/layout.css` 中 `workspace-grid-shell` 的布局定义；
- 依赖 `web-ui/src/styles/layout.css` 中 `app-shell-frame`、`manager-layout`、`workspace-column` 的壳层定义；
- 依赖 `web-ui/src/styles/components.css` 中 `files-panel`、`preview-panel` 的尺寸与伸缩样式；
- 依赖 `web-ui/src/stores/ui.ts` 提供的 `previewPanelVisible` 显隐状态；
- 需要与既有 `Tree View` 整栏显隐方案保持兼容，避免主工作区布局回退。

## 7. 风险与关注点

- `flex` 切换后需确认 header、`FilesTable`、预览正文、状态栏在纵向撑满时不出现滚动退化；
- 中间断点与小屏断点要分别验证，避免 `Preview Panel` 固定宽度导致主区被挤压；
- 需要确认 `ContextMenu`、`PathBar`、`Tasks Panel` 等外围结构不受布局模型切换影响；
- 若样式中仍存在基于 `grid` 假设的最小宽度或高度约束，需要一并收敛；
- 需控制改动边界，避免把组件内部合适的二维 `grid` 排版误改成更难维护的 `flex`。

## 8. 验收口径

- 壳层级主布局统一改为 `flex` 思路后，header、sidebar、workspace、preview 的伸缩关系清晰且可维护；
- `Preview Panel` 显示时，工作区呈现“主内容 + 固定宽度侧栏”；
- `Preview Panel` 隐藏时，`Files Panel` 自动占满主工作区，不再出现右侧空白列；
- `Tree View` 隐藏时，主工作区仍能自然占满，不依赖额外栅格回填；
- 中间断点与小屏断点行为符合预期，未出现横向溢出或异常留白；
- 不回退现有 `ActionBar`、文件列表、预览内容、左侧 `Tree View` 与任务面板行为；
- 后续 `code` 阶段完成后，`cd web-ui && npm run typecheck` 与 `cd web-ui && npm run build` 应通过；
- 完成默认 `code-review` 并把问题记录到 `docs_issue/`。
