# onekey-files-rs 开发任务拆分

本目录将 `docs_design` 中的规划整理为一组可以直接执行的开发任务。

目标不是重复设计，而是把设计稿收敛成可落地的任务包，便于逐项实施、验收和跟踪。

## 使用方式

- 按任务编号推进。
- 每个任务默认产出代码、基础文档和最小可验证结果。
- 如果某个任务跨文件较多，优先先完成骨架与闭环，再补充细节。

## 任务执行顺序

1. `01_workspace_bootstrap.md`
2. `02_common_protocol_models.md`
3. `03_server_agent_gateway.md`
4. `04_agent_runtime_connection.md`
5. `05_file_browse_and_stat.md`
6. `06_file_mutation_ops.md`
7. `07_file_download_relay.md`
8. `08_file_upload_relay.md`
9. `09_zip_unzip_tasks.md`
10. `10_web_console_basic.md`
11. `11_testing_and_hardening.md`
12. `12_web_shell_refactor.md`
13. `13_web_navigation_and_context.md`
14. `14_web_file_table_and_selection.md`
15. `15_web_toolbar_and_dialogs.md`
16. `16_web_task_panel_and_event_flow.md`
17. `17_web_preview_and_polish.md`
18. `18_web_navigation_history_state.md`
19. `19_web_navigation_initial_restore.md`
20. `20_web_navigation_popstate_restore.md`
21. `21_web_navigation_entrypoint_unification.md`
22. `22_web_path_bar_shell_unification.md`
23. `23_web_path_bar_editing_flow.md`
24. `24_web_path_bar_accessibility_and_responsive.md`
25. `25_web_path_bar_regression_and_validation.md`
26. `26_web_file_list_icon_foundation.md`
27. `27_web_file_list_icon_visual_polish.md`
28. `28_web_file_list_icon_regression_and_reuse.md`
29. `29_common_task_result_payload.md`
30. `30_agent_hash_async_task.md`
31. `31_server_hash_task_api_and_state.md`
32. `32_web_hash_task_flow.md`
33. `33_hash_task_e2e_and_regression.md`
34. `34_server_auth_config_and_runtime_state.md`
35. `35_server_basic_login_and_jwt_issue.md`
36. `36_server_jwt_middleware_and_api_protection.md`
37. `37_server_events_ws_jwt_auth.md`
38. `38_server_agent_token_map_and_ws_auth.md`
39. `39_web_login_jwt_storage_and_request_injection.md`
40. `40_web_events_auth_and_session_recovery.md`
41. `41_auth_e2e_and_docs.md`
42. `42_logging_schema_and_runtime_format.md`
43. `43_agent_operation_and_transfer_logs.md`
44. `44_server_auth_connection_logs.md`
45. `45_server_request_task_forward_logs.md`
46. `46_logging_regression_and_safety.md`
47. `47_server_task_history_config_and_store.md`
48. `48_server_task_history_restore.md`
49. `49_server_task_history_append_integration.md`
50. `50_server_task_history_tests_and_regression.md`
51. `51_web_vue_workspace_and_toolchain.md`
52. `52_web_vue_api_types_and_runtime_foundation.md`
53. `53_web_vue_auth_bootstrap_and_app_shell.md`
54. `54_web_vue_layout_tokens_and_panel_shell.md`
55. `55_web_vue_read_only_browsing_flow.md`
56. `56_web_vue_navigation_pathbar_and_history.md`
57. `57_web_vue_file_actions_preview_and_context_menu.md`
58. `58_web_vue_tasks_events_and_session_resilience.md`
59. `59_web_vue_build_embed_and_runtime_switch.md`
60. `60_web_vue_regression_validation_and_docs.md`
61. `61_web_vue_gap_closing_task_pack.md`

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
- `T61-T66`
  - Web Vue 差距收敛任务包：图标补齐、面板刷新入口恢复、预览开关、tooltip/toast、任务面板优化与视觉密度收口。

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
- [01_architecture.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/01_architecture.md)
- [02_protocol_and_flow.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/02_protocol_and_flow.md)
- [03_milestones.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/03_milestones.md)
- [04_web_basic_features.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/04_web_basic_features.md)
- [05_web_navigation_history.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/05_web_navigation_history.md)
- [06_web_path_bar_interaction.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/06_web_path_bar_interaction.md)
- [07_single_user_agent_auth.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/07_single_user_agent_auth.md)
- [08_web_file_list_icon_system.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/08_web_file_list_icon_system.md)
- [09_hash_async_task.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/09_hash_async_task.md)
- [10_server_task_history_jsonl.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/10_server_task_history_jsonl.md)
- [11_logging_standardization.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/11_logging_standardization.md)
- [11_web_frontend_stack_migration.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/11_web_frontend_stack_migration.md)
- [12_web_vue_gap_closing.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/12_web_vue_gap_closing.md)

本目录关注“怎么做”，`docs_design` 关注“为什么这样设计”。
