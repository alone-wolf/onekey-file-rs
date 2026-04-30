# T88: Web Files Panel 主页层级任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-14
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run test`
  - `cd web-ui && npm run build`

## 目标

为 `web-ui` 的 `Files Panel` 增加“主页 -> agent 页 -> root 页”的两级前置层级，让用户先看到全部 agent，再进入其挂载路径列表，最后进入真实文件目录。

## 前置依赖

- `docs_plan/026-web_files_panel_home_navigation_plan.md`
- `docs_design/027-web_files_panel_home_navigation_design.md`
- `docs_dev/062-freeze_domain_and_virtual_path.md`
- `docs_dev/064-frontend_resource_store_and_unified_tree.md`
- `docs_dev/065-frontend_virtual_navigation_and_url_migration.md`

## 交付物

- `Files Panel` 主页与 agent 页视图
- 容器路径 helper：`/agents`、`/agents/{agent}`
- 初始化默认进入主页
- PathBar / Breadcrumbs / Up 对容器路径的支持
- Tree View agent 节点与主页导航一致化
- 单元测试与构建回归

## 建议改动文件

- `web-ui/src/lib/virtual-path.ts`
- `web-ui/src/lib/virtual-path.test.ts`
- `web-ui/src/stores/files.ts`
- `web-ui/src/stores/navigation.ts`
- `web-ui/src/stores/resources.ts`
- `web-ui/src/types/resources.ts`
- `web-ui/src/components/files/FilesPanel.vue`
- 新增：`web-ui/src/components/files/FilesHomeView.vue`
- `web-ui/src/components/pathbar/PathBar.vue`
- `web-ui/src/components/tree-view/TreeView.vue`
- `web-ui/src/components/tree-view/TreeViewNode.vue`
- `web-ui/src/composables/useFileActions.ts`
- `web-ui/src/stores/navigation.test.ts`

## 实施步骤

1. 扩展虚拟路径 helper，支持主页 / agent 页分类与父路径计算
2. 调整 `resources store` 提供 agent/root 容器页所需的展示数据
3. 调整 `files store`，区分容器视图与真实目录视图
4. 调整 `navigation store`，默认进入主页并允许容器路径导航
5. 新增 `FilesHomeView`，渲染 agent 与 root 列表并支持双击进入
6. 调整 `FilesPanel`、PathBar、Tree View 与操作栏禁用态
7. 运行 `typecheck`、`test`、`build` 验证回归

## 联调要点

- URL 直接访问 `/ ?virtual_path=%2Fagents` 时应稳定进入主页
- URL 直接访问 `/ ?virtual_path=%2Fagents%2Fagent-a` 时应稳定进入 agent 页
- URL 访问旧的 root 路径时仍应直接打开目录页
- 从 root 点击 Up 应回到 agent 页，而不是直接停在 root
- Tree View 点击 agent 与 Files Panel 双击 agent 的结果一致

## 回归检查项

- 搜索模式仅在真实目录页可用
- 主页 / agent 页不允许上传、删除、重命名、压缩、预览
- root 页及其子目录的下载、预览、搜索、上下文菜单不回退
- Breadcrumb 文案优先显示 display name
- 浏览器前进/后退不会把容器页和目录页混淆

## 验收标准

- `Files Panel` 首屏展示 agent 列表
- 双击 agent 后展示该 agent 的挂载路径列表
- 双击 root 后进入真实文件列表
- PathBar / Up / Tree View / URL 历史行为一致
- `cd web-ui && npm run typecheck`
- `cd web-ui && npm run test`
- `cd web-ui && npm run build`
