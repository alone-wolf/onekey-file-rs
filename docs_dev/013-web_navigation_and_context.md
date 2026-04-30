# T13: 导航区与上下文区改版

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test --workspace`

## 目标

实现基础文件管理器的导航能力，包括 agent 列表、目录导航、面包屑、路径输入和当前目录过滤入口。

## 依赖

- `012-web_shell_refactor.md`
- `005-file_browse_and_stat.md`

## 范围

- Agent 列表交互优化。
- 当前 agent 目录树或目录导航入口。
- 面包屑导航。
- 路径输入框。
- 当前目录快速过滤。

## 建议改动

- `web/static/app.js`
- `web/static/style.css`

建议拆分的逻辑区域：

- `AgentList`
- `DirectoryTree`
- `Breadcrumbs`
- `PathInput`
- `CurrentDirectoryFilter`

## 关键要求

- 切换 agent 时自动进入默认根目录。
- 当前路径始终可见。
- 面包屑点击后可快速跳转。
- 当前目录过滤只做本地过滤，不额外请求 server。

## 交付物

- 可工作的 agent 切换区。
- 可工作的面包屑。
- 路径输入跳转能力。
- 当前目录过滤能力。

## 验收标准

- 用户可以不用手输完整路径完成绝大多数目录切换。
- 当前目录过滤能明显提升目录浏览效率。
- 当前上下文始终清晰，不容易迷路。

## 非目标

- 不在本任务中实现全局搜索或高级搜索。
