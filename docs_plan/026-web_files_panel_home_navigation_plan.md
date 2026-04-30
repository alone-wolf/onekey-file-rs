# Web Files Panel 主页层级规划

## 1. 背景

当前 `web-ui` 的 `Files Panel` 在初始化后会直接进入某个 `managed root`，文件区的最顶层就是：

- `/agents/{agent_id}/{root_alias}`

这意味着用户在文件区内看不到更高一级的资源池入口，也无法像 Windows 文件管理器“此电脑 -> 磁盘”那样，先看到所有资源实体，再进入某个实体下的挂载目录。

现有左侧 `Tree View` 已经具备 `agent -> managed root -> directory` 的结构，但主文件区仍然停留在“直接打开 root”的模式，导致：

- 文件区与左侧树的层级感知不一致；
- 初次进入页面时缺少统一主页；
- 用户无法在主工作区中直接感知“有哪些 agent”与“每个 agent 暴露了哪些根目录”。

## 2. 目标

本次规划目标是把 `Files Panel` 的可浏览层级向前提升两级，引入主页与 agent 子页：

- `主页`
  - 展示全部 `agents`
- `agent 子页`
  - 展示该 agent 下全部 `managed roots`
- `root 目录页`
  - 保持现有真实文件浏览与操作能力

目标体验对齐为：

- 首次进入 `Files Panel` 时先看到所有 agent；
- 双击 agent 进入该 agent 的“磁盘页”；
- 双击磁盘项（managed root）进入真实目录浏览；
- 面包屑、返回上级、URL 与树视图能共同表达这一层级。

## 3. 范围

### 3.1 本次纳入

- `Files Panel` 新增主页与 agent 子页两级视图；
- 为这两级视图定义前端内部可识别的容器路径；
- 调整初始化导航默认入口，从默认 root 改为主页；
- 调整 PathBar / Breadcrumbs / Up 行为，使其覆盖主页、agent 页、root 页三层；
- 调整 Tree View 中 agent 节点点击行为，与新的文件区层级保持一致；
- 对非真实目录视图禁用文件操作、搜索、预览和右键菜单；
- 补充对应单元测试与构建校验。

### 3.2 本次不纳入

- 不改 server / agent API；
- 不把 `/` 作为后端真实可列目录的统一入口；
- 不新增跨 agent 聚合搜索；
- 不修改任务系统、下载协议或 root 数据模型。

## 4. 分层路径策略

考虑到当前后端 `virtual_path` 仍以 `/agents/{agent}/{root}/...` 为真实目录边界，本轮前端采用“容器路径 + 真实路径”并存策略：

- 容器主页：`/agents`
- agent 容器页：`/agents/{agent_id}`
- 真实 root 页：`/agents/{agent_id}/{root_alias}`
- 真实目录页：`/agents/{agent_id}/{root_alias}/...`

约束：

- 只有 root 页及其子目录会请求 `virtual-fs` API；
- `/agents` 和 `/agents/{agent_id}` 仅在前端本地根据 `resources store` 生成展示项；
- 现有真实 `virtual_path` 规则不回退，兼容链接继续可用。

## 5. 实施顺序

1. 先冻结容器路径识别与父子关系规则；
2. 再改 `files/navigation/resources` 的状态与导航入口；
3. 再新增 `Files Panel` 的主页/agent 页视图组件；
4. 最后收口 `Tree View`、PathBar、操作栏禁用态与测试。

## 6. 依赖关系

- 依赖 `docs_plan/004-resource_pool_long_term.md` 的资源池方向；
- 依赖 `docs_plan/013-agent_distributed_file_source_frontend_migration_plan.md` 的统一虚拟路径前端迁移目标；
- 依赖 `docs_dev/062-freeze_domain_and_virtual_path.md`、`docs_dev/064-frontend_resource_store_and_unified_tree.md`、`docs_dev/065-frontend_virtual_navigation_and_url_migration.md` 的现有实现基础。

## 7. 阶段目标

### 阶段一：路径与状态层收口

- 能识别主页、agent 页、root 页三类路径；
- 初始化默认进入主页；
- URL 与历史状态可以正确恢复这三类页面。

### 阶段二：Files Panel 主页落地

- 主文件区可展示 agent 列表；
- 双击 agent 可进入 agent 子页；
- agent 子页可展示其 `managed roots`。

### 阶段三：交互一致性回归

- Up / Breadcrumbs / Tree View 行为一致；
- 非真实目录页面的动作按钮全部正确禁用；
- 测试通过且构建无回归。

## 8. 验收口径

满足以下条件即可视为本次规划完成：

- 页面首次打开时，`Files Panel` 首屏展示全部 agent；
- 双击 agent 后，文件区展示该 agent 下的挂载路径列表；
- 双击挂载路径后，进入现有真实文件浏览页；
- 从 root 连续点击 Up，可依次回到 agent 页和主页；
- PathBar 面包屑与 URL 能表达当前层级；
- 在主页和 agent 页不会误触发上传、重命名、搜索等目录操作。
