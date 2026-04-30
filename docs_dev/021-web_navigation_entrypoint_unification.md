# T21: Web 导航入口统一与回归验证

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `node --check web/static/app.js`、`cargo test --workspace`

## 目标

把目录树、面包屑、路径输入、双击目录、切换 agent、返回上级目录等入口统一到同一套导航历史写入逻辑中，并补上针对历史行为的回归验证。

## 依赖

- `018-web_navigation_history_state.md`
- `019-web_navigation_initial_restore.md`
- `020-web_navigation_popstate_restore.md`
- `005-web_navigation_history.md`

## 范围

- 统一所有目录导航入口走 `openPath(..., { history })`。
- 统一所有 agent 切换入口走 `selectAgent(..., { history })`。
- 保证刷新、任务完成刷新、agent 状态 websocket 更新不污染历史。
- 补充最小回归验证与人工验证清单。

## 建议改动

- `web/static/app.js`
- `crates/server/tests/e2e.rs`
- 如有必要，可补充 `README.md` 或相关文档中的导航说明

建议重点检查入口：

- agent 列表点击
- 目录树点击
- 面包屑点击
- 路径输入框回车
- `Go`
- `Up`
- 文件表格双击目录
- `refreshCurrentDirectory()`

## 关键要求

- 用户主动导航使用 `push`。
- 初始化修正或异常回退使用 `replace`。
- 浏览器历史恢复使用 `silent`。
- `showHidden` 切换、筛选、预览、任务刷新都不能进入历史。
- agent 切换也必须进入同一个全局导航栈，不能单独实现 per-agent 历史栈。

## 交付物

- 完整统一的导航入口行为。
- 一组可执行的回归验证步骤。
- 至少覆盖关键历史行为的自动化或半自动验证。

## 验收标准

- 所有目录跳转入口都能产生一致的浏览器历史行为。
- 刷新当前目录、刷新 agent 列表、websocket 事件更新不会新增历史记录。
- `showHidden` 切换不会成为浏览器后退步骤。
- 关键导航行为至少具备最小测试或明确的人工验证脚本。

## 非目标

- 不在本任务中引入完整前端路由框架。
- 不在本任务中把筛选词、预览或选择状态绑定到 URL。
