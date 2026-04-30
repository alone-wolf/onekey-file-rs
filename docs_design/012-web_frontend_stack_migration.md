# Web 前端技术栈迁移设计

本文件基于 [007-web_frontend_stack_migration.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_plan/007-web_frontend_stack_migration.md)，用于把当前 Web 从“原生静态 HTML + CSS + JavaScript”迁移到 `Node.js + TypeScript + Vue 3` 的方案下沉为可执行设计。

本设计的核心约束非常明确：

- 页面布局与现版高度一致
- 视觉样式与现版高度一致
- 核心功能与现版高度一致
- 主要交互路径与现版高度一致
- server API / WebSocket 协议尽量不变

这不是一次产品改版，而是一次“高一致性前端实现层迁移”。

## 1. 设计目标

本次迁移需要同时达成四类目标：

### 1.1 工程目标

- 用 `Vue 3 + TypeScript` 替代当前单文件脚本式实现
- 建立清晰的组件边界和状态边界
- 让后续功能继续扩展时不再依赖大体量全局脚本

### 1.2 一致性目标

- 旧版用户几乎不需要重新学习操作方式
- 旧版文档、截图、使用说明仍然大体适用
- 新版上线后，不引入明显的交互语义偏差

### 1.3 兼容性目标

- 保持当前 `server` 暴露的 HTTP API 基本不变
- 保持当前 `/api/ws/events` 事件通道模型基本不变
- 保持当前 JWT 鉴权方式不变
- 保持当前任务模型与文件操作语义不变

### 1.4 可切换目标

- 在迁移过程中允许旧版作为基线持续存在
- 允许分阶段替换，而不是一次性大爆炸切换
- 最终可以接入当前 server 的嵌入式发布方式

## 2. 当前实现分析

当前 Web 主要由以下文件组成：

- `web/static/index.html`
- `web/static/style.css`
- `web/static/app.js`

其中：

- `index.html` 承担页面骨架
- `style.css` 承担主要视觉样式
- `app.js` 同时承载状态、请求层、DOM 事件、渲染逻辑、弹窗逻辑、导航逻辑、任务逻辑和事件订阅逻辑

从迁移角度看，当前系统的优点与问题都很明显。

优点：

- API 边界已经存在
- WebSocket 事件模型已经存在
- 功能闭环已经跑通
- 布局和交互已经形成稳定基线

问题：

- 前端逻辑集中度过高
- DOM 与状态耦合过深
- 局部变更容易影响其他区域
- 很难对局部行为做稳定测试

因此迁移的最佳策略不是“重新设计”，而是“保持行为、拆解结构”。

## 3. 总体设计结论

## 3.1 保持 backend 稳定，替换 frontend 实现层

本设计默认不主动改变：

- API 路径
- API 请求参数
- API 响应结构
- WebSocket 握手语义
- 事件消息格式

如无必要，不在迁移中同步修改 server / agent 协议。

## 3.2 采用独立前端工程

建议新建独立目录：

- `web-ui/`

用于承载：

- `package.json`
- `tsconfig.json`
- `vite.config.ts`
- `src/`
- `public/`

不建议继续在 `web/static/` 里直接维护大型手写产物。

## 3.3 采用 SPA，但不强依赖复杂路由体系

当前产品本质上仍然是一个单页文件管理器。

建议：

- 继续采用单页应用模型
- 不把每个功能面板拆成独立页面路由
- 导航的核心仍然是“当前 agent + 当前 path”

浏览器历史依然遵循已有设计：

- 纳入历史：`agent`、`path`
- 不纳入历史：`showHidden`、过滤词、预览状态、任务面板开合状态等

这意味着：

- 可先不引入 `Vue Router`
- 或即便引入，也只把它作为轻量 history 桥接，而不是页面路由中心

## 3.4 迁移优先级以“还原现版体验”为先

迁移过程中如果出现冲突，优先级建议如下：

1. 行为一致
2. 布局一致
3. 样式一致
4. 代码结构优雅

也就是说：

- 不能为了结构漂亮而改掉用户已习惯的行为
- 不能为了引入某个框架范式而改变现有交互语义

## 4. 工程结构设计

## 4.1 目录结构建议

建议新前端工程采用如下结构：

```text
web-ui/
  package.json
  tsconfig.json
  vite.config.ts
  index.html
  src/
    main.ts
    App.vue
    styles/
      base.css
      tokens.css
      layout.css
      components.css
    api/
      http.ts
      auth.ts
      agents.ts
      files.ts
      tasks.ts
    ws/
      client.ts
      events.ts
    stores/
      auth.ts
      agents.ts
      navigation.ts
      files.ts
      tasks.ts
      ui.ts
    types/
      api.ts
      domain.ts
      ui.ts
    components/
      shell/
      auth/
      pathbar/
      actionbar/
      agents/
      directory-tree/
      files/
      tasks/
      preview/
      dialogs/
      feedback/
    composables/
      useAuth.ts
      useNavigation.ts
      useFileActions.ts
      useTaskEvents.ts
      useContextMenu.ts
```

设计原则：

- `api/` 只负责 HTTP
- `ws/` 只负责事件连接
- `stores/` 负责共享状态
- `components/` 负责 UI
- `composables/` 负责复用交互逻辑

## 4.2 核心状态切分

建议把现有大一统全局状态拆成以下几个 store。

### 4.2.1 `auth store`

职责：

- 登录
- 登出
- JWT 存取
- 初始化时调用 `/api/auth/me`
- 处理 token 失效

最小状态：

- `token`
- `currentUser`
- `isAuthenticated`
- `loginPending`
- `authChecked`

### 4.2.2 `agents store`

职责：

- 加载 agent 列表
- 维护在线状态
- 当前选中的 agent
- 记录每个 agent 的最近浏览上下文

最小状态：

- `agents`
- `selectedAgentId`
- `agentViewCache`
- `loading`

### 4.2.3 `navigation store`

职责：

- 当前浏览路径
- 路径栏展示态/编辑态
- 浏览器 history 同步
- 与 agent 切换联动

最小状态：

- `currentPath`
- `lastCommittedPath`
- `pathBarMode`
- `pathDraft`
- `navigationPending`

说明：

- `showHidden` 不属于浏览器历史状态
- 但它可以和 navigation 紧邻，或单独放到 `ui store`

### 4.2.4 `files store`

职责：

- 当前目录文件列表
- 当前目录过滤
- 选中项
- 排序
- 隐藏文件显示开关
- 预览对象

最小状态：

- `entries`
- `filterQuery`
- `selectedPaths`
- `sortKey`
- `sortDirection`
- `showHidden`
- `previewState`
- `loading`

### 4.2.5 `tasks store`

职责：

- 初始化拉取任务列表
- 任务排序
- 接收 WS 事件更新
- 任务筛选与 UI 展示状态

最小状态：

- `items`
- `loading`
- `initialized`
- `expanded`

### 4.2.6 `ui store`

职责：

- 面板折叠状态
- 弹窗状态
- 右键菜单状态
- toast / error 状态

最小状态：

- `agentsPanelCollapsed`
- `treePanelCollapsed`
- `tasksPanelCollapsed`
- `activeDialog`
- `contextMenu`
- `inlineError`

## 5. 组件设计

## 5.1 Shell 组件

建议顶层组件划分如下：

- `AppShell`
  - 登录后主壳体
- `LoginView`
  - 登录界面
- `FileManagerView`
  - 文件管理主视图

主视图再拆分为：

- `SidebarPanels`
- `MainWorkspace`
- `TasksPanel`

## 5.2 左侧区域组件

建议拆分：

- `AgentsPanel`
- `AgentList`
- `DirectoryTreePanel`
- `DirectoryTree`

要求：

- 保留当前折叠/展开行为
- 保留当前激活态高亮
- 保留 agent 切换与目录树联动语义

## 5.3 顶部上下文区组件

建议拆分：

- `PathBar`
- `DirectoryFilterInput`
- `ActionBar`

其中：

- `PathBar` 复用既有双态设计
- 过滤框保留在路径栏右侧
- 复制与编辑入口保持当前相对位置
- `ActionBar` 保持当前高频动作入口顺序

## 5.4 文件区组件

建议拆分：

- `FilesPanel`
- `FilesTable`
- `FilesTableHeader`
- `FilesTableRow`
- `EmptyState`

要求：

- 列布局与现版接近
- 图标体系与现版接近
- 双击目录进入、双击可预览文件保持一致
- 右键菜单触发行为保持一致

## 5.5 任务区组件

建议拆分：

- `TasksPanel`
- `TaskList`
- `TaskRow`

要求：

- 保留当前初始化主动拉取
- 保留当前排序规则
- 保留当前折叠/展开行为
- 保留当前任务状态色彩和进度语义

## 5.6 模态与上下文组件

建议拆分：

- `ConfirmDialog`
- `RenameDialog`
- `MoveDialog`
- `MkdirDialog`
- `ZipDialog`
- `UnzipDialog`
- `HashDialog` 或 `HashResultDialog`
- `ContextMenu`
- `ToastStack`

原则：

- 先保持交互行为一致
- 不引入额外的复杂视觉动画

## 6. API 与数据层设计

## 6.1 HTTP 层

建议定义统一的 `http client`：

- 自动附带 JWT
- 统一处理 401
- 统一解析错误结构
- 统一支持下载类请求

建议提供统一入口：

- `requestJson`
- `requestBlob`
- `requestRaw`

401 处理原则：

- 清空本地登录态
- 断开事件连接
- 跳回登录界面

## 6.2 API 模块拆分

建议按业务拆分：

- `auth.ts`
  - login
  - me
  - logout
- `agents.ts`
  - listAgents
- `files.ts`
  - listFiles
  - statFile
  - mkdir
  - rename
  - move
  - delete
  - hash
  - download
  - upload
  - zip
  - unzip
- `tasks.ts`
  - listTasks
  - getTask

## 6.3 类型约束

建议把现有接口类型统一放到：

- `src/types/api.ts`

如有需要，可直接复写一份前端侧镜像类型，或通过生成方式与 Rust 公共定义对齐。

当前阶段更务实的策略是：

- 先手写稳定的前端类型
- 后续再考虑代码生成或共享 schema

## 7. WebSocket 设计

## 7.1 连接模型

建议由单独的 `ws client` 负责：

- 建立 `/api/ws/events` 连接
- 首包发送 JWT 认证消息
- 接收任务、agent、系统状态事件
- 断线重连

## 7.2 连接生命周期

生命周期建议如下：

1. 登录成功
2. 初始化基础数据
3. 建立 WS
4. WS 首包发送认证消息
5. 认证通过后进入事件订阅
6. 登出或 401 时主动断开

## 7.3 事件分发

建议不要让组件直接消费原始 WebSocket 消息。

更合理的方式是：

- `ws client` 解析事件
- 按事件类型分发到相应 store

例如：

- 任务更新 -> `tasks store`
- agent 在线状态变化 -> `agents store`

## 8. 样式与视觉迁移设计

## 8.1 样式迁移原则

这次迁移的样式目标不是“升级视觉”，而是“复刻视觉”。

因此建议：

- 初期优先复用现有尺寸、间距、圆角、色彩和边框语义
- 先做一套 CSS token
- 再把旧样式按组件归位

## 8.2 Token 化建议

建议先抽取以下变量：

- 颜色
- 边框色
- 背景层级
- 间距
- 圆角
- 阴影
- 标题字号
- 面板标题字号
- 表格行高
- 工具栏按钮尺寸

把它们放到：

- `src/styles/tokens.css`

## 8.3 布局约束

必须保留当前以下布局语义：

- 页面高度固定为视口高度
- 主体使用纵向 `100%` 布局
- `Files` 区域超长时走内部滚动
- 左侧与下方任务区支持折叠
- `PathBar` 横向充满所在卡片
- 过滤框与路径栏共线
- `ActionBar` 作为独立操作行存在

## 8.4 图标策略

建议延续现有图标语义：

- action bar 图标
- 文件类型图标
- 文件夹图标
- 状态图标

不要在迁移阶段同步更换整套图标语言。

## 9. 导航与交互兼容设计

## 9.1 浏览历史

必须兼容既有设计：

- 浏览器历史只记录 `agent + path`
- `showHidden` 不进入 URL 和 history
- `popstate` 恢复不重复写历史

## 9.2 agent 切换

保留当前模型：

- 浏览器级历史是全局线性栈
- 每个 agent 仍保留局部浏览上下文缓存

效果：

- 后退/前进遵循真实操作顺序
- 主动切回某个 agent 时可恢复其最近浏览目录

## 9.3 PathBar

保留当前双态设计：

- 默认展示态
- 进入编辑态后可直接输入路径
- `Enter` 提交
- `Esc` 取消
- 复制、编辑入口位置与当前版本保持接近

## 9.4 Files 表格交互

需要保持以下行为一致：

- 单击选中
- 双击目录进入
- 双击可预览文件进入预览
- 右键菜单打开
- 多选行为一致
- 排序行为一致
- 当前目录过滤只做本地过滤

## 10. 构建与发布设计

## 10.1 本地开发

建议支持两种本地开发模式：

### 模式 A

- `server` 本地运行
- `web-ui` 使用 Vite dev server
- 前端请求代理到本地 server

适合高频前端开发。

### 模式 B

- 构建前端产物
- 由 server 提供静态页面

适合联调与回归。

## 10.2 产物接入

建议新增构建步骤：

1. `web-ui` 执行 `vite build`
2. 输出到固定目录，例如 `web/dist`
3. server 在构建期嵌入 `web/dist` 产物

这样可以保持当前单二进制发布体验。

## 10.3 兼容旧目录

迁移期间建议保留：

- `web/static/`

作为旧版基线与回归对照源，不立即删除。

待新版本稳定后，再决定是否淘汰旧目录。

## 11. 测试与验收设计

## 11.1 验收基线

建议把当前 Web 界面视为“基准实现”。

迁移验收应围绕以下问题：

- 布局是否接近
- 样式是否接近
- 功能是否完整
- 主要交互是否偏离

## 11.2 测试分层

建议至少覆盖：

- store 单测
- API 层单测
- 关键组件交互测试
- 关键页面流程测试

重点路径：

- 登录/登出
- 初始化加载
- agent 切换
- 目录导航
- 文件过滤
- 上传/下载/删除/重命名/移动
- 任务列表初始化与事件更新
- PathBar 编辑态与 history 行为

## 11.3 回归方式

建议每一阶段都做以下回归：

- 旧版 vs 新版 UI 对照
- 常用文件操作流程对照
- 任务面板行为对照
- 浏览器前进/后退行为对照

## 12. 实施阶段设计

## 12.1 第一阶段：基础工程与鉴权壳体

产出：

- `web-ui` 工程初始化
- 登录页
- 主壳体
- 基础样式 token
- 基础 HTTP 客户端

## 12.2 第二阶段：只读浏览闭环

产出：

- agent 列表
- 目录树
- 文件列表
- PathBar
- 当前目录过滤

这时应先做到“浏览稳定”，再继续写操作类功能。

## 12.3 第三阶段：任务与事件闭环

产出：

- 任务列表初始化
- WS 连接
- 任务更新联动
- agent 在线状态联动

## 12.4 第四阶段：文件操作闭环

产出：

- 上传
- 下载
- 新建目录
- 重命名
- 移动
- 删除
- 压缩
- 解压
- hash

## 12.5 第五阶段：高一致性收口

产出：

- 样式校准
- 图标校准
- 时间显示校准
- 空态、错误态、禁用态校准
- 各面板尺寸与滚动行为校准

## 12.6 第六阶段：默认切换

产出：

- server 构建链路切到新前端
- 运行说明更新
- 一键运行配置更新

## 13. 风险与应对

## 13.1 主要风险

- 前端组件化后出现细碎行为偏差
- 样式迁移后出现布局密度变化
- 历史导航行为回归
- 任务列表和 WS 联动回归
- 构建嵌入方式变更引入发布问题

## 13.2 控制策略

- 保持 API/WS 不变
- 分阶段替换
- 旧版保留为回归基线
- 每阶段先做行为对齐，再做结构优化
- 明确把“高度一致”作为验收约束，而不是口头目标

## 14. 结论

这项迁移的本质是：

- 保留现有系统语义
- 保留现有页面体验
- 替换现有前端实现方式

因此它不应被当作“顺手重做 Web”的机会，而应被当作一个强调兼容性和稳定性的专项工程。

只要坚持以下原则，这项工作就是可控的：

- API 不乱动
- 交互不乱改
- 布局不乱变
- 样式不乱换
- 先复刻，再清理，再优化

## 15. 当前验证快照

截至 `2026-04-01`，新的 `web-ui` 已完成以下迁移闭环：

- `Vue 3 + TypeScript + Vite` 工程骨架
- 登录页、JWT 持有、启动恢复与 open mode 兼容
- `agent` 列表、目录浏览、文件列表与本地过滤
- `agent + path` 历史、初始化恢复、`popstate` 与 `PathBar`
- Action bar、右键菜单、文本/图片预览
- 任务列表初始化与事件 WebSocket 基础联动
- 构建产物输出到 `web/dist/` 并由 `server` 默认提供

当前仍然存在的已知差异：

- 文件操作参数输入仍主要依赖浏览器原生 `prompt/confirm`
- 工具栏视觉尚未完全对齐旧版图标化样式
- 当前回归重点是核心结构、行为与功能闭环，尚未做逐像素视觉验收
