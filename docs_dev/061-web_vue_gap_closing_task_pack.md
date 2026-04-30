# T61-T66: Web Vue 差距收敛任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 最终验证:
  - `npm run test`
  - `npm run typecheck`
  - `npm run build`
- 对应设计: `013-web_vue_gap_closing.md`
- 执行方式: 本文件包含一组顺序执行的子任务，默认按 `T61 -> T66` 推进

## 目标

将 [013-web_vue_gap_closing.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/013-web_vue_gap_closing.md) 中定义的“旧版静态前端与当前 Vue 前端的剩余差距”拆解为一组可以直接落地的开发任务，并保持所有任务集中在同一个文档中管理。

本任务包聚焦以下范围：

- 文件列表图标与信息密度
- 侧栏面板头部的显式刷新入口
- 预览面板显示 / 隐藏控制
- tooltip / toast 反馈补齐
- 任务面板信息表达优化
- 全局视觉密度回归与最终验证

## 依赖

- `060-web_vue_regression_validation_and_docs.md`
- `013-web_vue_gap_closing.md`
- 如需复用文件图标分类规则，可参考 `026-web_file_list_icon_foundation.md`、`027-web_file_list_icon_visual_polish.md`、`028-web_file_list_icon_regression_and_reuse.md`

## 统一约束

- 旧版 `web/static/` 是体验基线，不是参考之一，而是主要参考。
- 尽量只改 `web-ui/`，不修改 server / agent 协议。
- 导航历史仍然只纳入 `agent + path`，不能把本任务包新增的界面偏好状态混入 history。
- 不允许重新引入重复动作、重复入口或语义冲突的按钮。
- 每个子任务完成后，都应补最小验证结果，并在本文件中更新对应状态。

## 建议改动范围

- `web-ui/src/components/files/*`
- `web-ui/src/components/agents/*`
- `web-ui/src/components/directory-tree/*`
- `web-ui/src/components/preview/*`
- `web-ui/src/components/tasks/*`
- `web-ui/src/components/feedback/*`
- `web-ui/src/components/shell/*`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/styles/*`
- 如有必要，可补充 `web-ui/src/**/*.test.ts`

---

## T61: Vue 文件列表图标与名称列信息增强

### 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run test`
  - `npm run typecheck`

### 目标

把旧版文件类型图标体系接入到 Vue 文件列表中，让用户在名称列可以快速区分目录、代码、文本、压缩包、图片、音频、视频、文档和未知文件。

### 范围

- 为 Vue 文件列表补充统一图标槽位。
- 复用既有的图标分类规则，不重新定义一套新映射。
- 校准图标、名称、选择态、hover 态和行高之间的关系。

### 建议改动

- `web-ui/src/components/files/FilesTable.vue`
- `web-ui/src/components/files/FilesTableRow.vue`
- 如有必要新增 `web-ui/src/components/files/FileTypeIcon.vue`
- 如有必要新增 `web-ui/src/lib/file-icons.ts`
- `web-ui/src/styles/components.css`

### 验收标准

- 名称列具备稳定的文件图标显示能力。
- 大小写扩展名、无扩展名和未知扩展名都能稳定回退。
- 图标接入后不影响单击、双击、右键、多选和排序。

---

## T62: Vue 侧栏面板头部刷新入口恢复

### 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run test`
  - `npm run typecheck`

### 目标

恢复旧版中 `Agents` 与 `Tree View` 面板头部的显式刷新按钮，让用户能够主动触发 agent 列表刷新和当前目录刷新。

### 范围

- 在 `Agents` 面板头部补 `Refresh Agents`。
- 在 `Directory Tree` 面板头部补 `Refresh Folder`。
- 接到现有 store / action 流程，不新增协议。

### 建议改动

- `web-ui/src/components/agents/AgentsPanel.vue`
- `web-ui/src/components/directory-tree/DirectoryTreePanel.vue`
- 相关 store 或 composable
- `web-ui/src/styles/components.css`

### 验收标准

- 用户能直观看到两个刷新入口。
- 重复点击不会造成明显异常状态。
- 刷新只更新对应数据，不污染导航历史。

---

## T63: Vue 预览面板显示 / 隐藏开关

### 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run test`
  - `npm run typecheck`

### 目标

恢复旧版的预览面板开关能力，让用户在“专注文件列表”和“查看预览”之间切换，而不改变当前路径导航语义。

### 范围

- 新增预览面板可见状态。
- 提供明确的显示 / 隐藏入口。
- 当预览面板关闭时，文件列表区域能够正确扩展。

### 建议改动

- `web-ui/src/stores/ui.ts`
- `web-ui/src/components/actionbar/ActionBar.vue`
- `web-ui/src/components/preview/PreviewPanel.vue`
- `web-ui/src/components/files/FilesPanel.vue`
- `web-ui/src/styles/layout.css`
- `web-ui/src/styles/components.css`

### 验收标准

- 用户能显式切换预览面板显隐。
- 该状态不会进入 URL、history 或 path 导航模型。
- 关闭预览面板后布局无明显断裂。

---

## T64: Vue tooltip / toast 反馈补齐

### 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run test`
  - `npm run typecheck`

### 目标

把当前偏弱的反馈系统补齐为两层：

- tooltip：解释图标或动作含义
- toast：展示短时成功、失败和任务结果反馈

### 范围

- 为图标按钮提供统一 tooltip 方案。
- 新增 toast 栈容器与基础生命周期。
- 保留 inline notice 作为兜底，不要求立即删除。

### 建议改动

- `web-ui/src/stores/ui.ts`
- 新增 `web-ui/src/components/feedback/*`
- `web-ui/src/components/actionbar/*`
- `web-ui/src/components/agents/*`
- `web-ui/src/components/directory-tree/*`
- `web-ui/src/components/shell/AppShell.vue`
- `web-ui/src/styles/components.css`

### 验收标准

- 主要图标按钮具备统一的悬浮说明。
- 操作成功、失败或任务完成时可显示短时 toast。
- tooltip 与 toast 不互相抢占、不与对话框冲突。

---

## T65: Vue 任务面板信息密度与状态表达优化

### 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run test`
  - `npm run typecheck`

### 目标

在不改变现有任务模型的前提下，优化任务列表的排序、状态标签、时间信息、结果摘要和失败可见性，使其更接近旧版的“快速扫读”体验。

### 范围

- 调整任务列表的默认排序与分组观感。
- 增强任务行的状态表达。
- 优化错误或结果摘要的可见位置。

### 建议改动

- `web-ui/src/components/tasks/TaskList.vue`
- `web-ui/src/components/tasks/TaskRow.vue`
- `web-ui/src/components/tasks/TasksPanelShell.vue`
- `web-ui/src/stores/tasks.ts`
- `web-ui/src/styles/components.css`

### 验收标准

- 运行中任务、刚完成任务、失败任务的优先级清晰。
- 用户在多任务场景下能快速识别“当前重点任务”。
- 优化后不影响现有事件同步与任务初始化逻辑。

---

## T66: Vue 全局视觉密度回归与差距收口验证

### 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run test`
  - `npm run typecheck`
  - `npm run build`

### 目标

在前述功能收敛完成后，对 Vue 版整体布局密度、面板节奏、按钮尺寸、反馈层位置和交互一致性做统一回归，并形成最终的差距关闭记录。

### 范围

- 压缩仍偏松的间距和局部尺寸。
- 对照旧版检查面板头部、按钮节奏、文件区与任务区分隔感。
- 补最小回归验证与文档更新。

### 建议改动

- `web-ui/src/styles/tokens.css`
- `web-ui/src/styles/layout.css`
- `web-ui/src/styles/components.css`
- 如有必要补充 `web-ui/src/**/*.test.ts`
- `docs_design/013-web_vue_gap_closing.md`
- `README.md` 或 `web-ui/README.md`

### 验收标准

- 页面整体密度与旧版相比不再有明显违和感。
- 常见流程回归通过：切换 agent、浏览目录、刷新、预览开关、主要文件操作、查看任务反馈。
- 已知残余差异被明确记录，而不是隐含遗留。

---

## 推荐执行顺序

1. `T61`
2. `T62`
3. `T63`
4. `T64`
5. `T65`
6. `T66`

## 推荐验证方式

- `npm run test`
- `npm run typecheck`
- `npm run build`
- 必要时进行旧版 `web/static` 与新版 `web-ui` 的截图对照和人工走查

## 交付物

- 一组面向 Vue 前端的差距收敛代码改动。
- 本文件内逐项更新后的完成状态与验证记录。
- 必要的样式、组件、测试和文档更新。

## 非目标

- 不在本任务包中扩展新的产品功能范围。
- 不在本任务包中重写 API 或事件协议。
- 不因为“更现代”而主动偏离旧版已经验证过的体验基线。
