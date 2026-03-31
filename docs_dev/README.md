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

## 任务分层

- `T01-T04`
  - 基础骨架与连接闭环。
- `T05-T09`
  - 文件能力与任务执行闭环。
- `T10-T11`
  - Web 入口、测试和稳定性补强。
- `T12-T17`
  - Web 基础文件管理器改版与交互增强。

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

本目录关注“怎么做”，`docs_design` 关注“为什么这样设计”。
