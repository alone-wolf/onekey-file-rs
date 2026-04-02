# onekey-files-rs 设计规划

本目录用于沉淀项目一期到后续演进的设计底稿，面向当前这个“Rust + Tokio + Axum + WebSocket”的远程文件访问系统。

## 项目目标

构建一个三端协作的远程文件访问工具：

- `agent` 部署在被控机器上，负责文件系统访问、目录读取、文件上传下载、基础文件操作。
- `server` 部署在云端，负责长连接管理、消息转发、任务编排、状态汇聚，以及为前端提供统一访问入口。
- `client/web` 负责远程浏览文件、触发操作、查看传输状态与结果。

一期的核心目标是先打通最小可用链路，不做认证鉴权，只关注“能稳定连通、能列目录、能传文件、能做基础文件操作”。

## 文档索引

- `01_architecture.md`
  - 总体架构、三端职责、核心模块、关键数据流。
- `02_protocol_and_flow.md`
  - 通信模型、消息协议建议、典型交互流程、错误处理。
- `03_milestones.md`
  - 一期范围、里程碑、仓库结构建议、测试与风险控制。
- `04_web_basic_features.md`
  - 基于基础功能规划的 Web 信息架构、交互设计与前端落地建议。
- `05_web_navigation_history.md`
  - Web 目录导航与浏览器前进/后退绑定设计，仅纳入 `agent + path`，不纳入 `showHidden` 等显示偏好。
- `06_web_path_bar_interaction.md`
  - Web 统一路径栏双态交互设计，把面包屑导航与路径编辑收敛到同一组件，并保持与既有导航历史模型兼容。
- `07_single_user_agent_auth.md`
  - 二期安全专项设计，定义单用户登录、agent 配对授权、会话校验、令牌生命周期与三端改造边界。
- `08_web_file_list_icon_system.md`
  - `Files` 列表图标体系设计，收敛目录图标、文件类别图标、映射优先级、视觉约束与前端集成方式。
- `09_hash_async_task.md`
  - 文件 hash 异步任务化设计，将大文件 hash 计算从同步接口改为任务执行，并统一任务结果回传模型。
- `10_server_task_history_jsonl.md`
  - Server 任务历史持久化设计，使用 JSONL 追加日志保存任务快照，并在启动时恢复任务历史。
- `10_logging_standardization.md`
  - `agent` / `server` 标准化日志设计，定义事件命名、字段规范、日志级别、敏感信息约束和分阶段落地方案。
- `11_web_frontend_stack_migration.md`
  - Web 前端技术栈迁移设计，将当前原生静态前端迁移到 `Node.js + TypeScript + Vue 3`，并以布局、样式、功能和交互与现版高度一致为核心目标。
- `12_web_vue_gap_closing.md`
  - Vue 版 Web 与旧版静态前端的差距收敛设计，聚焦剩余体验差距、优先级和验收标准。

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

1. `01_architecture.md`
2. `02_protocol_and_flow.md`
3. `03_milestones.md`
4. `04_web_basic_features.md`
5. `05_web_navigation_history.md`
6. `06_web_path_bar_interaction.md`
7. `07_single_user_agent_auth.md`
8. `08_web_file_list_icon_system.md`
9. `09_hash_async_task.md`
10. `10_server_task_history_jsonl.md`
11. `10_logging_standardization.md`
12. `11_web_frontend_stack_migration.md`
13. `12_web_vue_gap_closing.md`
