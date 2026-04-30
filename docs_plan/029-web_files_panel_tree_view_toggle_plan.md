# Web Files Panel Tree View 切换按钮规划

## 1. 背景

当前左侧 `Tree View` 已支持通过自身标题区折叠/展开，但用户在主工作区操作 `Files Panel` 时，缺少一个位于顶部 `ActionBar` 的就近入口来快速切换左侧树显示状态。

用户希望在 `Files Panel` 顶部 `action-bar` 左侧新增一个 `Tree View` 的 `show/hide` 切换按钮，用于快速显示或隐藏左侧树面板。

## 2. 目标

- 在 `Files Panel` 顶部 `ActionBar` 左侧新增 `Tree View` 显隐切换按钮；
- 点击按钮可切换左侧 `Tree View` 整栏的显示状态；
- 按钮提示文案随当前状态在 `Show Tree View` / `Hide Tree View` 间切换；
- `Tree View` 不再保留面板自身标题区的折叠/展开逻辑；
- 不影响现有 `Show Hidden`、上传、下载、预览等动作分组。

## 3. 范围

### 3.1 本次纳入

- 扩展 `ActionBar` 左侧首个动作组；
- 把左侧树从“面板内部折叠”改为“类似 Preview Panel 的整栏 show/hide”；
- 调整布局栅格，使隐藏树时主工作区占满宽度；
- 收敛 `ui store` 中 Tree View 的显隐状态命名与行为；
- 补充本次 `plan / design / dev` 文档；
- 运行前端最小类型检查验证。

### 3.2 本次不纳入

- 不新增 Tree View 可见性持久化偏好；
- 不调整 `manager-layout` 的响应式断点策略；
- 不新增专门的组件测试。

## 4. 实施顺序

1. 先确认 `ActionBar` 与 `ui store` 的现有切换能力；
2. 再沉淀 `plan / design / dev` 文档；
3. 再把 `Tree View` 从内部折叠改为整栏显隐；
4. 再移除标题区自带的折叠入口；
5. 最后运行 `cd web-ui && npm run typecheck && npm run build` 验证。

## 5. 依赖关系

- 依赖 `web-ui/src/stores/ui.ts` 中 Tree View 显隐状态与切换方法；
- 依赖 `web-ui/src/components/actionbar/ActionBar.vue` 的动作分组结构；
- 依赖 `web-ui/src/components/shell/SidebarPanels.vue` 与 `web-ui/src/styles/layout.css` 的左栏布局；
- 依赖 `web-ui/src/components/tree-view/TreeViewPanel.vue` 的标题区与内容区结构。

## 6. 验收口径

- `Files Panel` 顶部 `ActionBar` 左侧出现 `Tree View` 切换按钮；
- 左侧树显示时提示为 `Hide Tree View`，隐藏时提示为 `Show Tree View`；
- 点击按钮后左侧 `Tree View` 整栏隐藏/显示，主工作区宽度随之变化；
- `Tree View` 标题区不再承担折叠/展开动作；
- 既有 `Show Hidden`、预览、上传、下载等按钮行为不回退；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
