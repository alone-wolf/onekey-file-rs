# Web Files Panel 主页层级设计

## 1. 设计目标

本设计用于把 `web-ui` 的 `Files Panel` 从“默认直接打开 root”的目录视图，升级为“主页 -> agent 页 -> root 页 -> 子目录”的分层浏览体验。

核心目标：

- 在主文件区引入类似 Windows 文件管理器磁盘页的主页；
- 使用最小范围改动复用现有 `resources store`、`navigation store` 与 `virtual-fs` API；
- 不破坏现有 root 级文件操作、搜索、预览、上下文菜单与 URL 兼容行为。

## 2. 关键设计结论

### 2.1 容器路径只存在于前端导航层

本轮新增两类“容器路径”：

- `/agents`
- `/agents/{agent_id}`

它们的作用仅限于：

- URL 表达当前页面；
- PathBar / Breadcrumbs / Up 计算；
- Files Panel 选择展示哪种列表。

它们**不会**发送给 `virtual-fs` API，也不要求后端支持列出这两个路径。

### 2.2 真实文件目录仍维持现有虚拟路径格式

真实目录仍然只在以下路径上成立：

- `/agents/{agent_id}/{root_alias}`
- `/agents/{agent_id}/{root_alias}/...`

因此：

- 现有 `listVirtualFiles()`、搜索、预览、上传、下载、文件操作接口保持不变；
- 前端只需在导航进入容器路径时切换为本地生成的列表视图。

### 2.3 Files Panel 采用“双视图”而不是伪造文件项

不把 agent/root 容器项伪装成 `VirtualFileEntry`，原因：

- 真实文件动作过多，复用 `VirtualFileEntry` 容易引出误操作；
- agent/root 容器项没有真实 `size`、`modified_at`、`capabilities` 语义；
- 文件表格和主页卡片页在信息结构上不同。

因此 Files Panel 拆成两种显示模式：

- `virtual-home`
  - 渲染主页或 agent 页的资源列表
- `directory`
  - 渲染现有 `FilesTable`

### 2.4 初始导航默认改为主页

当前初始化逻辑会自动打开某个默认 root。改造后改为：

- 优先恢复 URL / history 中已有路径；
- 否则默认进入 `/agents`。

这样可以让文件区与资源池模型一致，也与用户提出的“主页”诉求一致。

## 3. 路径模型设计

## 3.1 路径分类

建议在前端新增路径分类 helper：

- `home`
  - `/agents`
- `agent`
  - `/agents/{agent_id}`
- `root`
  - `/agents/{agent_id}/{root_alias}`
- `directory`
  - `/agents/{agent_id}/{root_alias}/...`
- `invalid`
  - 其他路径

判定规则：

- `segments[0] !== 'agents'` 时视为非法；
- `segments.length === 1` 为 `home`；
- `segments.length === 2` 为 `agent`；
- `segments.length === 3` 为 `root`；
- `segments.length > 3` 为 `directory`。

## 3.2 父路径规则

父路径规则统一为：

- `/agents` -> `null`
- `/agents/{agent}` -> `/agents`
- `/agents/{agent}/{root}` -> `/agents/{agent}`
- `/agents/{agent}/{root}/a` -> `/agents/{agent}/{root}`
- `/agents/{agent}/{root}/a/b` -> `/agents/{agent}/{root}/a`

这样 Up 与 Breadcrumbs 可以跨容器路径与真实目录统一工作。

## 3.3 Agent 与 Root 路径构造

新增两个 helper：

- `buildAgentsHomePath()` -> `/agents`
- `buildAgentHomePath(agentId)` -> `/agents/{agentId}`

现有 `buildVirtualPath(agentId, rootAlias, relativePath)` 保持不变，用于真实目录路径。

## 4. 状态层设计

## 4.1 Files Store 新增浏览上下文

`files store` 增加当前视图上下文，例如：

- `currentViewKind`
  - `virtual-home` | `directory`
- `currentHomeScope`
  - `agents` | `agent` | `none`
- `currentHomeAgentId`
  - 当前 agent 页对应的 `agent_id`

行为：

- 打开 `/agents` 时：
  - 清空目录态 `currentLocation`
  - 清空目录 entries / search / selection
  - 切换到主页视图
- 打开 `/agents/{agent}` 时：
  - 清空目录态
  - 切换到 agent 页视图
- 打开 root / directory 路径时：
  - 继续调用 `listVirtualFiles`
  - 恢复现有目录浏览态

## 4.2 Files Store 提供主页项数据

新增一个面向主页视图的 computed：

- 在 `/agents` 下返回 `agent` 项列表；
- 在 `/agents/{agent}` 下返回该 agent 的 `managed root` 列表；
- 在真实目录页返回空数组。

展示项建议包含：

- `kind`
  - `agent` | `root`
- `id`
- `label`
- `description`
- `path`
- `readonly`
- `online`
- `meta`

## 4.3 Navigation Store 改造点

- `navigateToAgent(agentId)` 从“打开默认 root”改为“打开 agent 页”；
- `resolveInitialNavigation()` 默认打开 `/agents`；
- `submitPathBarDraft()` 允许 `/agents`、`/agents/{agent}`、`/agents/{agent}/{root}`；
- `buildBreadcrumbs()` 不再依赖 `currentLocation`，而是依赖路径分类和 `resources store` 查询名称。

## 5. 组件设计

## 5.1 Files Panel 主视图区

新增 `FilesHomeView.vue`，负责渲染两种主页列表：

- 主页
  - agent 卡片/行列表
- agent 页
  - managed root 卡片/行列表

交互规则：

- 单击：高亮当前项（如需要）
- 双击：进入 `item.path`
- 不提供右键菜单
- 不显示文件 size / modified 列

信息表达建议：

### agent 项

- 主标题：`display_name`
- 副信息：`agent_id` 或 `hostname`
- 状态：`online` / `offline`
- 补充信息：root 数量

### root 项

- 主标题：`display_name`
- 副信息：真实挂载路径 `real_path`
- 状态：`readonly`（如适用）
- 补充信息：`alias`

## 5.2 Files Panel 状态文案

底部状态栏文案按视图切换：

- 主页/agent 页：`{count} items • Double-click to open`
- 目录页：继续沿用当前选择统计
- 搜索模式：保持现有搜索结果头部与状态栏

## 5.3 PathBar / Breadcrumbs

面包屑规则建议为：

- `/agents` -> `Agents`
- `/agents/{agent}` -> `Agents / {agent display_name}`
- `/agents/{agent}/{root}` -> `Agents / {agent display_name} / {root display_name}`
- 更深目录继续追加相对路径段

优先显示：

- `agent.display_name`
- `root.display_name`

必要时可在 tooltip/title 中保留原始 `agent_id` / `alias`。

## 5.4 Action Bar

Action Bar 不拆分结构，但依赖现有 capability/readonly 计算自然禁用。

为了避免误导：

- 上传、创建目录、重命名、移动、删除、压缩、搜索等操作在容器页应全部禁用；
- 预览与下载在容器页也禁用；
- `show hidden` 可保留，因为 agent/root 页中隐藏态不参与过滤，也不会产生副作用。

## 5.5 Tree View

Tree View 已具备 `agent -> root -> directory` 层级，因此只做一致性调整：

- agent 节点的 `path` 改为 `/agents/{agent}`；
- 点击 agent 节点后，主文件区进入 agent 页而不是默认 root；
- root 节点与目录节点行为保持不变。

## 6. 风险与权衡

## 6.1 为什么不直接把 `/` 做成主页

长期资源池方向确实是统一根 `/`，但当前 URL、PathBar 校验与 `virtual_path` 心智已围绕 `/agents/...` 建立。

本轮选择 `/agents` 作为主页，是为了：

- 尽量少改已有路径规则；
- 保持对当前 `virtual_path` 的兼容；
- 用最小代价先落地主文件区主页。

后续若要继续演进到真正的 `/`，可以在此前端容器路径模型之上再做一层映射。

## 6.2 为什么不把主页项直接塞进 FilesTable

这样虽然能少建一个组件，但会带来：

- 列定义与信息密度不匹配；
- 真实文件操作误绑到 agent/root 项；
- 代码里出现更多“如果是伪文件则...”分支。

单独组件的维护成本更低，也更容易做成类似磁盘页的视觉结构。

## 7. 验收标准

- 默认进入 `/agents`，并展示 agent 列表；
- 双击 agent 后进入 `/agents/{agent}`，展示其挂载 root 列表；
- 双击 root 后进入 `/agents/{agent}/{root}`，文件浏览与操作链路不回退；
- PathBar、Up、浏览器前进后退都能覆盖三层；
- Tree View 点击 agent 与主文件区语义一致；
- `npm run typecheck`、`npm run test`、`npm run build` 通过。
