# T18: Web 导航历史状态模型与 URL 编解码

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `node --check web/static/app.js`

## 目标

为 Web 文件管理器建立最小可用的页面导航历史模型，只把 `agent + path` 写入浏览器历史和 URL，为后续初始化恢复与前进/后退恢复提供统一基础。

## 依赖

- `013-web_navigation_and_context.md`
- `005-web_navigation_history.md`

## 范围

- 定义导航历史 state 结构。
- 定义 URL 查询参数格式。
- 新增统一的历史写入工具函数。
- 为现有导航函数增加 history 模式参数骨架。
- 明确全局导航栈与 agent 局部缓存的职责边界。

## 建议改动

- `web/static/app.js`

建议新增以下函数：

- `readNavigationStateFromUrl()`
- `buildNavigationUrl({ agentId, path })`
- `writeNavigationHistory({ agentId, path }, mode)`

建议引入以下约束：

- 只写入 `agent`
- 只写入 `path`
- 不写入 `showHidden`
- 不写入 `filterQuery`
- 不写入 `selectedPaths`
- 不为不同 agent 维护独立浏览器历史栈

## 关键要求

- `history.pushState` 与 `history.replaceState` 必须统一从同一函数调用。
- 只有“目录位置变化”才允许进入历史。
- 当前 `selectAgent()` 与 `openPath()` 需要预留 `push / replace / silent` 模式参数，即使本任务中还不完全接入。
- 浏览器历史必须是全局线性栈；agent 只允许保留最近浏览位置等局部缓存。

## 交付物

- 可复用的导航 state 编解码函数。
- 明确的历史写入边界。
- 为后续任务准备好的导航模式参数接口。

## 验收标准

- 前端代码中出现统一的 URL/state 编解码入口。
- 页面可以生成包含 `agent + path` 的规范化 URL。
- 当前设计明确排除 `showHidden` 等显示偏好进入历史。

## 非目标

- 不在本任务中完成页面刷新恢复。
- 不在本任务中完成浏览器后退/前进恢复。
- 不在本任务中改造全部导航入口。
