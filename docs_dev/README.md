# onekey-files-rs 开发任务拆分

本目录将 `docs_design` 中的规划整理为一组可以直接执行的开发任务。

目标不是重复设计，而是把设计稿收敛成可落地的任务包，便于逐项实施、验收和跟踪。

## 使用方式

- 按任务编号推进。
- 每个任务默认产出代码、基础文档和最小可验证结果。
- 如果某个任务跨文件较多，优先先完成骨架与闭环，再补充细节。

## 任务执行顺序

1. `001-workspace_bootstrap.md`
2. `002-common_protocol_models.md`
3. `003-server_agent_gateway.md`
4. `004-agent_runtime_connection.md`
5. `005-file_browse_and_stat.md`
6. `006-file_mutation_ops.md`
7. `007-file_download_relay.md`
8. `008-file_upload_relay.md`
9. `009-zip_unzip_tasks.md`
10. `010-web_console_basic.md`
11. `011-testing_and_hardening.md`
12. `012-web_shell_refactor.md`
13. `013-web_navigation_and_context.md`
14. `014-web_file_table_and_selection.md`
15. `015-web_toolbar_and_dialogs.md`
16. `016-web_task_panel_and_event_flow.md`
17. `017-web_preview_and_polish.md`
18. `018-web_navigation_history_state.md`
19. `019-web_navigation_initial_restore.md`
20. `020-web_navigation_popstate_restore.md`
21. `021-web_navigation_entrypoint_unification.md`
22. `022-web_path_bar_shell_unification.md`
23. `023-web_path_bar_editing_flow.md`
24. `024-web_path_bar_accessibility_and_responsive.md`
25. `025-web_path_bar_regression_and_validation.md`
26. `026-web_file_list_icon_foundation.md`
27. `027-web_file_list_icon_visual_polish.md`
28. `028-web_file_list_icon_regression_and_reuse.md`
29. `029-common_task_result_payload.md`
30. `030-agent_hash_async_task.md`
31. `031-server_hash_task_api_and_state.md`
32. `032-web_hash_task_flow.md`
33. `033-hash_task_e2e_and_regression.md`
34. `034-server_auth_config_and_runtime_state.md`
35. `035-server_basic_login_and_jwt_issue.md`
36. `036-server_jwt_middleware_and_api_protection.md`
37. `037-server_events_ws_jwt_auth.md`
38. `038-server_agent_token_map_and_ws_auth.md`
39. `039-web_login_jwt_storage_and_request_injection.md`
40. `040-web_events_auth_and_session_recovery.md`
41. `041-auth_e2e_and_docs.md`
42. `042-logging_schema_and_runtime_format.md`
43. `043-agent_operation_and_transfer_logs.md`
44. `044-server_auth_connection_logs.md`
45. `045-server_request_task_forward_logs.md`
46. `046-logging_regression_and_safety.md`
47. `047-server_task_history_config_and_store.md`
48. `048-server_task_history_restore.md`
49. `049-server_task_history_append_integration.md`
50. `050-server_task_history_tests_and_regression.md`
51. `051-web_vue_workspace_and_toolchain.md`
52. `052-web_vue_api_types_and_runtime_foundation.md`
53. `053-web_vue_auth_bootstrap_and_app_shell.md`
54. `054-web_vue_layout_tokens_and_panel_shell.md`
55. `055-web_vue_read_only_browsing_flow.md`
56. `056-web_vue_navigation_pathbar_and_history.md`
57. `057-web_vue_file_actions_preview_and_context_menu.md`
58. `058-web_vue_tasks_events_and_session_resilience.md`
59. `059-web_vue_build_embed_and_runtime_switch.md`
60. `060-web_vue_regression_validation_and_docs.md`
61. `061-web_vue_gap_closing_task_pack.md`
62. `062-freeze_domain_and_virtual_path.md`
63. `063-server_managed_roots_and_agents_api.md`
64. `064-frontend_resource_store_and_unified_tree.md`
65. `065-frontend_virtual_navigation_and_url_migration.md`
66. `066-virtual_fs_adapter_and_file_operations.md`
67. `067-cross_agent_task_and_transfer_mvp.md`
68. `068-permission_readonly_capability_integration.md`
69. `069-task_panel_events_testing_and_cleanup.md`
70. `070-web_ui_advanced_search_task_pack.md`
71. `076-agent_config_file_env_task_pack.md`
72. `081-web_ui_tasks_panel_refactor_task_pack.md`
73. `082-web_tooltip_disabled_trigger_task_pack.md`
74. `083-streaming_zip_download_task_pack.md`
75. `084-download_filename_encoding_task_pack.md`
76. `085-web_ui_unified_download_action_task_pack.md`
77. `086-server_web_ui_debug_runtime_release_embed_task_pack.md`
78. `087-linux_x86_64_cross_compile_task_pack.md`
79. `088-web_files_panel_home_navigation_task_pack.md`

## 任务分层

- `T01-T04`
  - 基础骨架与连接闭环。
- `T05-T09`
  - 文件能力与任务执行闭环。
- `T10-T11`
  - Web 入口、测试和稳定性补强。
- `T12-T17`
  - Web 基础文件管理器改版与交互增强。
- `T18-T21`
  - Web 导航历史、页面恢复与浏览器前进后退绑定。
- `T22-T25`
  - Web 统一路径栏双态交互、可访问性与回归验证。
- `T26-T28`
  - Web 文件列表图标体系、视觉收口与回归验证。
- `T29-T33`
  - Hash 异步任务化、任务结果模型扩展、前端接入与回归验证。
- `T34-T41`
  - 轻量认证方案：Basic Auth 登录、JWT 运行时会话、事件通道鉴权、agent 静态 token 与前端接入。
- `T42-T46`
  - `agent` / `server` 标准化日志：事件模型、输出格式、操作日志、任务流转日志与敏感信息回归检查。
- `T47-T50`
  - Server 任务历史 JSONL 持久化：配置、恢复、运行时追加与回归验证。
- `T51-T60`
  - Web 前端技术栈迁移：Vue3 + TS 工程骨架、API/状态层、页面壳体、浏览与操作迁移、构建接入以及与现版高一致性回归。
- `T61`
  - Web Vue 差距收敛任务包收口。
- `T62-T69`
  - 分布式文件源任务包：冻结领域模型、服务端受管资源、统一虚拟树、虚拟路径导航、跨 agent 任务、权限治理与回归清理。
- `T70-T75`
  - `web-ui` 高级搜索任务包：搜索模型、服务端接口 MVP、前端弹窗入口、结果模式、交互复用与回归验证。
- `T76-T80`
  - `agent` 配置迁移任务包：`YAML + env` 双源配置、统一加载入口、显式配置错误、测试回归与文档示例收口。
- `T81-T86`
  - `web-ui` 任务面板重构任务包：共享展示 helper、面板视图态 composable、组件拆分、store 边界收敛、样式整理与回归验证。
- `T83-T87`
  - 流式 Zip 下载任务包：`download_zip` capability、协议扩展、agent 流式压缩、server relay、`web-ui` `Download as Zip` 动作拆分与联调回归。
- `T88-T89`
  - `web-ui` 主页层级与下载体验收口任务包：补齐 `Files Panel` 主页/agent 页、下载文件名编码修复、统一下载入口收敛与交互语义统一。
- `T90-T94`
  - Server Web UI 运行模式任务包：调试态继续运行时静态托管，发布态切换为静态资源嵌入，并补齐构建期校验、测试回归和 README 说明。
- `T95-T98`
  - Linux x86_64 交叉编译与发布任务包：补齐统一构建脚本、容器化 Linux 构建路径、前端产物前置校验、产物收口与 README 说明。
- `T99`
  - `onekey-runtime` 启动阶段 `build-workspace` 卡顿诊断任务包：聚焦耗时复现、锁等待排查、构建范围识别与优化建议。

## 交付标准

每个任务都应该尽量包含以下内容：

- 明确代码改动范围。
- 最小可运行闭环。
- 可观察的日志或接口输出。
- 基本错误处理。
- 对应的验收标准。

## 与设计文档的关系

设计来源：

- [README.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/README.md)
- [001-architecture.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/001-architecture.md)
- [002-protocol_and_flow.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/002-protocol_and_flow.md)
- [003-milestones.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/003-milestones.md)
- [004-web_basic_features.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/004-web_basic_features.md)
- [005-web_navigation_history.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/005-web_navigation_history.md)
- [006-web_path_bar_interaction.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/006-web_path_bar_interaction.md)
- [007-single_user_agent_auth.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/007-single_user_agent_auth.md)
- [008-web_file_list_icon_system.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/008-web_file_list_icon_system.md)
- [009-hash_async_task.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/009-hash_async_task.md)
- [010-server_task_history_jsonl.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/010-server_task_history_jsonl.md)
- [011-logging_standardization.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/011-logging_standardization.md)
- [012-web_frontend_stack_migration.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/012-web_frontend_stack_migration.md)
- [013-web_vue_gap_closing.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/013-web_vue_gap_closing.md)
- [014-web_ui_optimization_plan.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/014-web_ui_optimization_plan.md)
- [015-web_ui_advanced_search_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/015-web_ui_advanced_search_design.md)
- [016-web_ui_tasks_panel_layout_optimization.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/016-web_ui_tasks_panel_layout_optimization.md)
- [017-agent_distributed_file_source_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/017-agent_distributed_file_source_design.md)
- [018-agent_config_file_env_migration.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/018-agent_config_file_env_migration.md)
- [019-web_ui_tasks_panel_refactor_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/019-web_ui_tasks_panel_refactor_design.md)
- [020-web_tooltip_floating_ui_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/020-web_tooltip_floating_ui_design.md)
- [021-streaming_zip_download_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/021-streaming_zip_download_design.md)
- [022-download_filename_encoding_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/022-download_filename_encoding_design.md)
- [023-web_ui_unified_download_action_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/023-web_ui_unified_download_action_design.md)
- [024-agent_root_scoped_deny_paths_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/024-agent_root_scoped_deny_paths_design.md)
- [025-server_web_ui_debug_runtime_release_embed_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/025-server_web_ui_debug_runtime_release_embed_design.md)
- [026-linux_x86_64_cross_compile_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/026-linux_x86_64_cross_compile_design.md)

本目录关注“怎么做”，`docs_design` 关注“为什么这样设计”。
