# onekey-files-rs 设计规划

本目录用于沉淀项目一期到后续演进的设计底稿，面向当前这个“Rust + Tokio + Axum + WebSocket”的远程文件访问系统。

## 项目目标

构建一个三端协作的远程文件访问工具：

- `agent` 部署在被控机器上，负责文件系统访问、目录读取、文件上传下载、基础文件操作。
- `server` 部署在云端，负责长连接管理、消息转发、任务编排、状态汇聚，以及为前端提供统一访问入口。
- `client/web` 负责远程浏览文件、触发操作、查看传输状态与结果。

一期的核心目标是先打通最小可用链路，不做认证鉴权，只关注“能稳定连通、能列目录、能传文件、能做基础文件操作”。

## 文档索引

- `001-architecture.md`
  - 总体架构、三端职责、核心模块、关键数据流。
- `002-protocol_and_flow.md`
  - 通信模型、消息协议建议、典型交互流程、错误处理。
- `003-milestones.md`
  - 一期范围、里程碑、仓库结构建议、测试与风险控制。
- `004-web_basic_features.md`
  - 基于基础功能规划的 Web 信息架构、交互设计与前端落地建议。
- `005-web_navigation_history.md`
  - Web 目录导航与浏览器前进/后退绑定设计，仅纳入 `agent + path`，不纳入 `showHidden` 等显示偏好。
- `006-web_path_bar_interaction.md`
  - Web 统一路径栏双态交互设计，把面包屑导航与路径编辑收敛到同一组件，并保持与既有导航历史模型兼容。
- `007-single_user_agent_auth.md`
  - 二期安全专项设计，定义单用户登录、agent 配对授权、会话校验、令牌生命周期与三端改造边界。
- `008-web_file_list_icon_system.md`
  - `Files` 列表图标体系设计，收敛目录图标、文件类别图标、映射优先级、视觉约束与前端集成方式。
- `009-hash_async_task.md`
  - 文件 hash 异步任务化设计，将大文件 hash 计算从同步接口改为任务执行，并统一任务结果回传模型。
- `010-server_task_history_jsonl.md`
  - Server 任务历史持久化设计，使用 JSONL 追加日志保存任务快照，并在启动时恢复任务历史。
- `011-logging_standardization.md`
  - `agent` / `server` 标准化日志设计，定义事件命名、字段规范、日志级别、敏感信息约束和分阶段落地方案。
- `012-web_frontend_stack_migration.md`
  - Web 前端技术栈迁移设计，将当前原生静态前端迁移到 `Node.js + TypeScript + Vue 3`，并以布局、样式、功能和交互与现版高度一致为核心目标。
- `013-web_vue_gap_closing.md`
  - Vue 版 Web 与旧版静态前端的差距收敛设计，聚焦剩余体验差距、优先级和验收标准。
- `014-web_ui_optimization_plan.md`
  - 吸收外部 UI/UX 评审意见后的 `web-ui/` 优化调整方案，聚焦当前阶段应吸收的建议、分阶段目标和近期落地清单。
- `015-web_ui_advanced_search_design.md`
  - `web-ui/` 高级搜索设计方案，定义 `Quick Filter + Advanced Search` 双层模型、结果视图、前后端接口建议与分阶段落地路径。
- `016-web_ui_tasks_panel_layout_optimization.md`
  - `web-ui/` 的 `Tasks` 面板排版优化方案，聚焦任务列表压缩、详情区分层、长内容折叠和传输型任务的后续表达扩展。
- `017-agent_distributed_file_source_design.md`
  - `agent` 作为分布式文件源的统一设计文档，定义统一虚拟命名空间、资源模型、跨 agent 文件管理器与渐进迁移路径。
- `018-agent_config_file_env_migration.md`
  - `agent` 配置源迁移设计，从纯 env 模式升级到 `YAML + env` 双源配置，明确 `Env > Config File > Default` 的优先级、加载流程、校验规则与迁移策略。
- `019-web_ui_tasks_panel_refactor_design.md`
  - `web-ui/` 中 `Tasks Panel` 的重构设计，聚焦任务面板的状态分层、组件拆分、展示模型收敛、样式边界优化与分阶段实施顺序。
- `020-web_tooltip_floating_ui_design.md`
  - `web-ui/` Tooltip 改造设计，引入 `@floating-ui/vue` 统一处理定位、翻转、边界避让与禁用态说明可见性。
- `021-streaming_zip_download_design.md`
  - 流式 Zip 下载设计，定义 `Download as Zip` 的协议、HTTP 接口、能力模型以及后端与 `web-ui` 同轮闭环接入方案。
- `024-agent_root_scoped_deny_paths_design.md`
  - Agent root scoped deny paths 设计，在配置文件中将 `deny_paths` 作为 root 子项，并与 root 的 `access` 一起收敛为统一路径访问模型。
- `025-server_web_ui_debug_runtime_release_embed_design.md`
  - Server Web UI 运行模式设计：调试态继续读取 `web/dist/` 运行时静态文件，发布态改为把 `web/dist/` 嵌入 `server` 二进制，并通过统一静态资源模块收敛两种模式。
- `026-linux_x86_64_cross_compile_design.md`
  - Linux x86_64 交叉编译与发布设计：通过统一脚本封装原生 Linux 构建与 Docker 容器构建，稳定产出 `server` / `agent` 的 Linux x86_64 二进制。
- `027-web_files_panel_home_navigation_design.md`
  - `web-ui` `Files Panel` 主页层级设计，定义 `/agents` 与 `/agents/{agent}` 容器路径、主页视图组件、Breadcrumbs 与 Tree View 一致性策略。

## 关键设计结论

- 采用 `agent -> server` 的主动外连模式，避免服务端直连内网机器。
- `server` 主要做控制面和流量中转，不做长期文件存储。
- `agent` 与 `server` 使用 WebSocket 长连接。
- `web client` 与 `server` 建议采用 `HTTP API + WebSocket 事件` 组合：
  - HTTP 处理页面请求、列表、下载、上传入口。
  - WebSocket 处理在线状态、任务进度、异步事件推送。
- 一期协议优先使用 `JSON`，先保证可调试性和开发效率；后续如有性能压力可切换为 `MessagePack` 或 `Protobuf`。
- 一期不做认证功能，但必须明确标记为“仅开发/内网/受控环境可用”，不应直接暴露在公网上长期运行。

## 一期范围

- Agent 上线注册、心跳、断线重连。
- 浏览目录、查看文件元数据。
- 下载文件。
- 上传文件。
- 创建目录、删除文件/目录、重命名。
- Web 侧基础文件管理界面。
- Server 侧任务与连接管理。

## 一期暂不纳入

- 用户系统、登录、RBAC、细粒度权限。
- 多租户隔离。
- 断点续传。
- 文件版本管理。
- 全量文件搜索索引。
- P2P 或直连打洞传输。
- 高可用集群和复杂调度。

## 建议阅读顺序

如果要按落地顺序推进，建议先看：

1. `001-architecture.md`
2. `002-protocol_and_flow.md`
3. `003-milestones.md`
4. `004-web_basic_features.md`
5. `005-web_navigation_history.md`
6. `006-web_path_bar_interaction.md`
7. `007-single_user_agent_auth.md`
8. `008-web_file_list_icon_system.md`
9. `009-hash_async_task.md`
10. `010-server_task_history_jsonl.md`
11. `011-logging_standardization.md`
12. `012-web_frontend_stack_migration.md`
13. `013-web_vue_gap_closing.md`
14. `014-web_ui_optimization_plan.md`
15. `015-web_ui_advanced_search_design.md`
16. `016-web_ui_tasks_panel_layout_optimization.md`
17. `017-agent_distributed_file_source_design.md`
18. `018-agent_config_file_env_migration.md`
19. `019-web_ui_tasks_panel_refactor_design.md`
20. `020-web_tooltip_floating_ui_design.md`
21. `021-streaming_zip_download_design.md`
22. `024-agent_root_scoped_deny_paths_design.md`
23. `025-server_web_ui_debug_runtime_release_embed_design.md`
24. `026-linux_x86_64_cross_compile_design.md`
25. `031-runtime_build_workspace_slow_diagnosis_design.md`
