# Agent Distributed File Source Frontend Migration Plan

## 1. 文档定位

本文件专门用于指导前端从当前实现迁移到 `agent-distributed-file-source` 目标形态。

它是**迁移文档**，服务于以下工作：

- 现有 Web UI 改造
- 状态模型过渡
- 组件树重构
- 兼容已有 `agent + path` 浏览模式
- 最终落到统一虚拟树和统一任务面板

它不负责定义全局领域模型或全局 API 细节，那部分由：

- `docs_plan/011-agent_distributed_file_source_domain_model.md`
- `docs_plan/012-agent_distributed_file_source_api.md`

负责。

## 2. 当前前端现状

从现有实现看，前端当前是“按 agent 分片的文件浏览器”。

核心特点：

- 顶部存在当前 agent 选择器
- 左侧树只展示当前选中 agent 的 `root_dirs`
- 文件面板只展示当前 agent 当前路径
- 主要导航上下文是 `agent + path`
- API 调用基本都依赖 `agentId + path`

这说明当前系统已经具备分布式文件源的基础，但还没有形成“统一文件平面”。

## 3. 迁移目标

迁移后的前端目标形态：

- 在左侧树中统一展示多个 agent
- 在每个 agent 下展示受管 roots，而不是裸 `root_dirs`
- 主导航状态从 `agent + path` 升级为 `virtual_path`
- 文件面板基于统一路径工作
- 任务面板能够展示跨 agent 任务
- UI 能显示在线状态、能力集、只读标识、冲突策略结果

## 4. 迁移原则

### 4.1 先兼容，后替换

先建立兼容层，不直接一次性删除现有 `agent + path` 模型。

### 4.2 先抽象状态，再替换组件

优先改 store、domain adapter、API adapter，再改 UI 组件。

### 4.3 先统一左侧树，再统一操作栏

浏览模型是第一优先级，操作模型第二优先级。

### 4.4 先保留顶部 agent 选择器

即使引入统一树，前期仍可保留顶部 agent 选择器作为快捷过滤器或快速聚焦入口。

## 5. 当前前端模型与目标模型对照

### 5.1 当前模型

- 当前节点：`selectedAgentId`
- 当前路径：`currentPath`
- 列目录参数：`agentId + path`
- 树节点来源：当前 agent 的 `root_dirs`
- 路由参数：`agent`、`path`

### 5.2 目标模型

- 当前焦点：`currentVirtualPath`
- 当前上下文：`currentLocation`
- 列目录参数：`virtual_path`
- 树节点来源：所有可见 `agents + managed_roots`
- 路由参数：`virtual_path`

## 6. 建议新增的前端状态对象

### 6.1 Resource Directory Store

建议新增一个资源目录 store，负责维护：

- `agents`
- `managedRoots`
- `agentStatusMap`
- `rootMap`
- `capabilityMap`

作用：

- 为左侧统一树提供数据源
- 为权限和只读标记提供查询能力

### 6.2 Virtual Navigation Store

建议新增一个以 `virtual_path` 为核心的导航 store，负责：

- 当前虚拟路径
- 面包屑生成
- URL 同步
- 路由兼容转换

### 6.3 Legacy Navigation Adapter

建议新增兼容层，将老数据映射为新模型：

- `selectedAgentId + currentPath -> virtual_path`
- `virtual_path -> agent_id + path`

作用：

- 让旧组件短期内仍可工作
- 支撑逐步迁移

### 6.4 File Operation Capability Store

建议增加操作能力上下文：

- 当前 root 是否只读
- 当前节点支持哪些动作
- 当前选中路径是否允许跨 agent 操作

## 7. 组件层迁移建议

### 7.1 顶部 Header

当前：

- 作为当前 agent 的强选择入口

迁移后：

- 第一阶段保留 agent 下拉框
- 第二阶段将其降级为“聚焦 agent”或“过滤器”
- 第三阶段可根据产品反馈决定是否保留

### 7.2 左侧 Tree View

当前：

- 只显示当前 agent 的 roots

目标：

- 显示 `All Agents`
- 每个 agent 节点下显示其 `managed_roots`
- root 下继续展示目录树

建议树结构：

- `All Agents`
- `Agent Node`
- `Managed Root Node`
- `Directory Node`

### 7.3 Path Bar

当前：

- 显示当前 agent 的目录路径

目标：

- 以虚拟路径生成面包屑
- 允许手动输入虚拟路径
- 仍可选择性显示“映射到哪个 agent / root”

### 7.4 Files Panel

当前：

- 基于当前 agent 当前路径列目录

目标：

- 基于 `virtual_path` 列目录
- 显示所属 agent / root 的辅助信息
- 对只读 root 禁用写操作

### 7.5 Action Bar

需要新增或调整：

- 跨 agent 复制/移动入口
- 冲突策略选择
- 当前 root 能力反馈
- 只读标记反馈

### 7.6 Tasks Panel

目标：

- 显示跨 agent 任务来源与目标
- 显示传输进度
- 可按 agent、任务类型过滤

## 8. API 适配层迁移

### 8.1 现状

当前 `src/api/files.ts` 风格是：

- `listFiles(agentId, path)`
- `statFile(agentId, path)`
- `uploadFile(agentId, path, file)`

### 8.2 迁移建议

新增一层以虚拟路径为中心的 API 适配器，例如：

- `listVirtualPath(virtualPath)`
- `statVirtualPath(virtualPath)`
- `createDirectory(virtualPath)`
- `copyVirtualPaths(sourcePaths, targetVirtualPath)`

### 8.3 过渡策略

- 第一阶段：新 adapter 内部仍调用旧接口
- 第二阶段：切换到新 `/api/v1/fs/...`
- 第三阶段：清理旧 `agent + path` 适配函数

## 9. 路由与 URL 迁移

### 9.1 当前形态

URL 主要依赖：

- `?agent=...&path=...`

### 9.2 目标形态

建议迁移为：

- `?virtual_path=...`

可选扩展：

- `?focus_agent=...`
- `?panel=tasks`

### 9.3 兼容策略

页面初始化时：

1. 如果存在 `virtual_path`，优先按新模式解析
2. 如果只有 `agent + path`，先转换为 `virtual_path`
3. 如果都不存在，则进入默认入口

## 10. UI 数据映射建议

### 10.1 当前树节点模型

树节点当前本质上只有目录层级。

### 10.2 新树节点模型

建议统一为：

- `node_type = system_root`
- `node_type = agent`
- `node_type = managed_root`
- `node_type = directory`
- `node_type = synthetic_group`

每个树节点建议包含：

- `node_id`
- `node_type`
- `label`
- `virtual_path`
- `expandable`
- `status`
- `readonly`
- `capabilities`

## 11. 分阶段实施计划

### 阶段 1：引入领域适配层

目标：

- 新增 `ManagedRoot` / `VirtualPath` 的前端表示
- 不改动太多 UI

建议工作：

- 新增 domain adapter
- 新增 API adapter
- 让现有 agent 数据可被包装成临时 `managed_root`

### 阶段 2：引入统一树数据源

目标：

- 左侧树可同时展示多个 agent

建议工作：

- 新增资源目录 store
- 重构 TreeView 数据源
- 保留顶部 agent 选择器作为聚焦器

### 阶段 3：切换主导航模型

目标：

- 把主导航切换为 `virtual_path`

建议工作：

- 新增 Virtual Navigation Store
- 路由支持 `virtual_path`
- 面包屑和地址栏改造

### 阶段 4：切换操作模型

目标：

- 文件操作从 `agent + path` 迁移到 `virtual_path`

建议工作：

- ActionBar / ContextMenu 改造
- FilesPanel 选择逻辑改造
- 读写权限与 capability 判断接入

### 阶段 5：支持跨 agent 任务

目标：

- 用户可以从一个 agent 复制到另一个 agent

建议工作：

- 新增 copy/move 任务 UI
- 任务详情显示来源和目标
- 增加冲突处理反馈

### 阶段 6：清理遗留模型

目标：

- 下线大部分 `agent + path` 页面级依赖

建议工作：

- 清理 legacy adapter
- 清理冗余 state
- 清理仅服务旧路径模式的组件逻辑

## 12. 关键兼容点

### 12.1 兼容当前选中 agent 逻辑

短期内保留：

- `selectedAgentId`

但它从“全局核心状态”降级为：

- 树过滤条件
- 默认展开焦点
- 上传目标默认 agent

### 12.2 兼容当前缓存结构

当前目录缓存可能基于 `path` 或 `agent + path`。

迁移建议：

- 新缓存 key 统一改为 `virtual_path`
- 提供一层旧缓存迁移映射

### 12.3 兼容当前任务展示

任务卡片目前可能只展示 `agent_id + path`。

迁移后建议补充：

- `source_virtual_path`
- `target_virtual_path`
- `source_agent_id`
- `target_agent_id`

## 13. 风险与应对

### 13.1 风险：双模型长期并存

问题：

- `agent + path` 与 `virtual_path` 共存太久会加重维护负担

应对：

- 设定过渡期限
- 所有新增能力只接入新模型

### 13.2 风险：TreeView 重构影响现有交互

问题：

- 展开逻辑、缓存逻辑、选中逻辑都可能受影响

应对：

- 先重构数据源，再重构交互层
- 增加关键行为测试

### 13.3 风险：用户对“当前 agent”概念弱化不适应

问题：

- 老用户可能习惯先切 agent 再浏览

应对：

- 过渡期保留顶部 agent 快捷入口
- 左侧树默认先展开最近使用 agent

## 14. 建议的前端文件改造方向

下面这些区域会是重点改造对象：

- `src/stores/agents.ts`
- `src/stores/files.ts`
- `src/stores/navigation.ts`
- `src/api/files.ts`
- `src/components/tree-view/*`
- `src/components/pathbar/*`
- `src/components/files/*`
- `src/components/tasks/*`
- `src/components/shell/AppShell.vue`

## 15. 建议的新增前端模块

建议后续新增：

- `src/stores/resources.ts`
- `src/stores/virtual-navigation.ts`
- `src/api/virtual-fs.ts`
- `src/lib/virtual-path.ts`
- `src/lib/resource-mappers.ts`
- `src/types/resources.ts`

## 16. 验收标准建议

迁移阶段至少应满足：

- 可以在一个树中浏览多个 agent
- 可以打开任意可见 root
- URL 可以稳定表达当前虚拟路径
- 当前页面写操作能正确识别只读 root
- 跨 agent 复制操作可以发起并看到任务进度
- 旧链接在过渡期仍可访问

## 17. 下一步建议

在真正开始改代码前，建议继续产出两类补充材料：

- 前端状态结构草图
- 组件改造顺序清单

如果后续开始实施，这份迁移文档应继续细化成：

- MVP 改造清单
- 每阶段 PR 切分策略
- 测试与回归点清单
