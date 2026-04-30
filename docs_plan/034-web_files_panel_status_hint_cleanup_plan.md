# Web Files Panel 底部说明文案清理规划

## 1. 背景

当前 `Files Panel` 底部左侧存在一条状态摘要，按场景显示数量与提示信息，例如：

- `N items • No selection`
- `N items • M selected`
- `N items • Double-click to open`

用户当前确认的真实需求不是删除整个状态指示器，而是仅移除后半截说明性文案，尤其是 `Double-click to open` 这种介绍性提示。

## 2. 目标

- 保留 `Files Panel` 底部状态指示器；
- 删除 `Home View` 中 `Double-click to open` 这类说明性后缀；
- 不影响文件列表、搜索结果头部和顶部动作栏；
- 收敛底部状态摘要逻辑，只保留数量与选择信息。

## 3. 范围

### 3.1 本次纳入

- 调整 `web-ui/src/components/files/FilesPanel.vue`，恢复底部状态栏渲染；
- 调整底部状态摘要逻辑，在 `Home View` 中仅显示数量；
- 恢复 `files-panel-status` 样式；
- 补齐本次 `plan / design / dev / issue` 文档；
- 运行前端最小验证。

### 3.2 本次不纳入

- 不调整顶部 `ActionBar` 的动作布局；
- 不修改搜索结果头部展示文案；
- 不改动文件选择、预览、右键菜单、Tree View 等交互逻辑；
- 不新增组件测试。

## 4. 实施顺序

1. 先记录用户对需求的纠偏意见到 `docs_issue/`；
2. 再同步修正 `plan / design / dev` 文档；
3. 再恢复底部状态栏并删去说明性后缀；
4. 最后执行静态审查并补充新的 `issue` 文档。

## 5. 依赖关系

- 依赖 `web-ui/src/components/files/FilesPanel.vue` 的底部状态区域结构；
- 依赖 `web-ui/src/styles/components.css` 中 `files-panel-status` 的样式定义；
- 依赖 `web-ui/package.json` 提供的 `typecheck` 与 `build` 验证脚本。

## 6. 验收口径

- `Files Panel` 左下角状态栏仍存在；
- `Home View` 仅显示数量，不再显示 `Double-click to open`；
- 目录视图与搜索模式下仍正常显示数量/选择摘要；
- 搜索模式下顶部结果摘要仍正常显示；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
