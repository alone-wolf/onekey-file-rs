# T10: Web 管理端基础界面

## 状态

- [x] 已完成
- 完成时间: 2026-03-30
- 验证方式: `cargo test --workspace`

## 目标

提供一期可用的 Web 管理端，至少覆盖 agent 列表、文件浏览、基础操作入口和传输状态展示。

## 依赖

- `003-server_agent_gateway.md`
- `005-file_browse_and_stat.md`
- `006-file_mutation_ops.md`
- `007-file_download_relay.md`
- `008-file_upload_relay.md`
- `009-zip_unzip_tasks.md`

## 范围

- agent 列表页
- 文件浏览页
- 上传下载入口
- mkdir、rename、move、delete 操作入口
- zip、unzip 操作入口
- 任务状态与错误反馈

## 建议改动

- `web/` 工程脚手架
- 基础路由
- API 客户端
- 事件订阅

建议优先落地的页面或区域：

- Agent 列表
- 文件表格
- 面包屑导航
- 操作弹窗
- 任务面板

## 交付物

- 可访问的 Web 页面。
- 基于 server API 的基础文件管理流程。
- 最小事件订阅能力。

## 验收标准

- 可以从页面完成列目录、上传、下载和基础文件操作。
- 操作成功与失败都有可见反馈。
- 至少能看到上传下载与压缩解压任务的状态变化。

## 非目标

- 不在本任务中实现复杂 UI 美化。
- 不在本任务中实现登录与权限控制。
