# onekey-files-rs 功能规划

本目录用于沉淀面向 Web 文件管理器的功能规划分层，区分近期范围、进阶能力与长期演进方向。

## 文档索引

- `001-basic_features.md`
  - 当前优先规划的基础文件管理能力。
- `002-advanced_features.md`
  - 中期可迭代的进阶文件管理能力。
- `003-not_planned_for_now.md`
  - 当前阶段明确暂不纳入规划的能力范围。
- `004-resource_pool_long_term.md`
  - “资源池”长期规划，把系统抽象为虚拟根 `/`，并将 `agent` 视为资源实体，为统一导航、跨资源扩展和虚拟路径模型预留演进空间。
- `005-single_user_agent_auth.md`
  - 单用户 + agent 授权验证专项规划，当前采用轻量方案：Web 用 `Basic Auth` 登录换 JWT，JWT 仅存于 server 运行内存且随重启失效，agent 使用 env 预置的静态 Bearer token，server 通过 `ONEKEY_AGENT_TOKENS_MAP` 读取多 agent token 映射。
- `006-file_list_icon_system.md`
  - `Files` 列表图标体系规划，收敛目录图标、文件类别图标、扩展名映射规则与落地顺序。
- `007-web_frontend_stack_migration.md`
  - Web 前端技术栈迁移规划，从当前原生静态页面迁移到 `Node.js + TypeScript + Vue 3`，要求布局、样式、交互和功能与现版保持高度一致，并尽量保持 server API / WebSocket 协议不变。
- `008-web_ui_decoupling_and_reuse_plan.md`
  - Web 文件管理器解耦规划，将当前 `web-ui` 从 onekey 的 `agents + server` 运行时模型中抽离，收敛为可嵌入、可适配、可复用到其他系统中的文件管理能力模块。
- `009-agent_forbidden_paths_and_access_model.md`
  - Agent 侧禁止路径与访问权限模型规划，建议在配置文件中将 `deny_paths` 作为 root 子项，与 root 的 `access` 一起建模；env 仅保留简单覆盖能力，不承载嵌套 deny 结构。
- `010-agent_distributed_file_source_plan.md`
  - 将 `agent` 视作分布式文件源的总体规划，定义集中式文件管理器的目标形态、收益、边界与分阶段推进方式。
- `011-agent_distributed_file_source_domain_model.md`
  - 分布式文件源领域模型草案，统一 `agent`、受管资源、虚拟路径与任务实体的建模方式。
- `012-agent_distributed_file_source_api.md`
  - 分布式文件源 API 草案，约束控制面 / 数据面接口、兼容迁移策略与前后端调用模型。
- `013-agent_distributed_file_source_frontend_migration_plan.md`
  - 分布式文件源前端迁移规划，指导现有 `web-ui` 从 `agent + path` 浏览模式迁移到统一虚拟树与虚拟路径导航。
- `014-web_ui_i18n_plan.md`
  - Web UI 国际化规划，面向后续多语言支持收敛文案管理、语言切换和渐进迁移策略。
- `015-web_ui_component_library_migration_plan.md`
  - Web UI 组件库迁移规划，目标是把当前自造的通用组件逐步迁移到成熟库之上，同时保留现有视觉风格与文件管理器领域组件。
- `016-agent_config_file_env_migration.md`
  - Agent 配置迁移规划，从纯 env 模式升级到“配置文件 + env”双来源配置，并明确 `env > 配置文件 > 默认值` 的优先级与落地步骤。
- `017-task_system_crate_extraction_plan.md`
  - 任务系统抽取为独立 crate 的规划，明确通用任务内核与文件域扩展的边界、推荐模块结构和分阶段迁移路径。
- `020-web_tooltip_disabled_trigger_followup.md`
  - Web Tooltip 禁用态触发补充规划，解决按钮禁用时 Tooltip 不显示导致的可用性问题。
- `021-streaming_zip_download_plan.md`
  - 流式 Zip 下载能力规划，面向目录/多选下载场景，规划“边压缩边传输”的后端链路与分阶段接入路径。
- `024-server_web_ui_debug_runtime_release_embed_plan.md`
  - Server Web UI 运行模式专项规划：调试态继续运行时静态托管，发布态切换为静态产物嵌入，兼顾本地联调效率与单二进制分发体验。
- `025-linux_x86_64_cross_compile_plan.md`
  - Linux x86_64 交叉编译与发布规划，收敛原生 Linux 构建、macOS 容器化构建、前端产物前置校验和统一输出目录。
- `026-web_files_panel_home_navigation_plan.md`
  - `web-ui` `Files Panel` 主页层级规划，把主文件区从默认 root 浏览升级为 `主页 -> agent 页 -> root 页` 的分层浏览。
- `030-runtime_build_workspace_slow_diagnosis_plan.md`
  - `onekey-runtime` 启动时 `build-workspace` 长时间停留问题的诊断规划，聚焦复现路径、瓶颈识别和处理顺序。

## 规划分层

- 近期规划
  - 以基础文件浏览、操作、传输和 Web 交互闭环为主。
- 中期规划
  - 在基础闭环稳定后，补齐更强的文件管理能力与交互效率能力。
- 长期规划
  - 引入资源池、虚拟路径、统一实体模型等抽象，支撑多资源类型和更完整的文件管理器体验。
- 专项规划
  - 对跨越 server、agent、web 三端的横切问题单独立项，例如单用户与 agent 的授权验证。
