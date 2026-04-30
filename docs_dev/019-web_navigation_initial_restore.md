# T19: Web 首次加载导航恢复与异常回退

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `node --check web/static/app.js`

## 目标

让页面在首次加载或刷新时，能够根据 URL 中的 `agent + path` 尽量恢复到对应浏览位置；如果 URL 无效，则自动回退并修正 URL。

## 依赖

- `018-web_navigation_history_state.md`
- `005-web_navigation_history.md`

## 范围

- 改造 `loadAgents()` 的首次加载流程。
- 在 agent 列表加载后优先按 URL 恢复导航。
- 当 URL 中的 agent 或 path 无效时进行回退。
- 使用 `replaceState` 修正无效 URL。

## 建议改动

- `web/static/app.js`

建议新增或补强：

- `restoreNavigationFromHistory(state, options)`
- `resolveInitialNavigation()`

建议覆盖的异常场景：

- URL 中 agent 不存在
- URL 中 path 不存在
- path 无权限访问
- 当前没有在线 agent

## 关键要求

- 首次加载的恢复优先级高于“默认打开第一个 agent 根目录”。
- 回退时必须使用 `replaceState`，不要污染历史栈。
- `loadAgents(true)` 这类数据刷新流程不应误触发首次恢复逻辑。

## 交付物

- 刷新后可恢复当前浏览位置的页面行为。
- URL 无效时的自动回退与修正逻辑。
- 对应的 toast 或错误提示。

## 验收标准

- 有效 URL 刷新后能恢复到对应 agent 与目录。
- 无效 agent 会回退到可用 agent 并修正 URL。
- 无效 path 会回退到该 agent 根目录并修正 URL。
- 无在线 agent 时页面保持空态且不写入无意义历史。

## 非目标

- 不在本任务中处理浏览器 `popstate`。
- 不在本任务中统一所有导航入口的历史写入。
