# T20: Web 浏览器前进后退恢复

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `node --check web/static/app.js`

## 目标

将浏览器原生前进、后退与 Web 文件管理器的目录导航绑定，使用户能通过浏览器历史在 agent 与目录之间回退和前进。

## 依赖

- `018-web_navigation_history_state.md`
- `019-web_navigation_initial_restore.md`
- `005-web_navigation_history.md`

## 范围

- 增加 `window.addEventListener("popstate", ...)`。
- 根据历史 state 或当前 URL 恢复 agent 与 path。
- 为恢复流程接入 `silent` 模式，避免循环写历史。
- 为恢复失败场景增加回退与 URL 修正。

## 建议改动

- `web/static/app.js`

建议补强：

- `restoreNavigationFromHistory(state, { history: "silent" })`
- `selectAgent(agentId, options)`
- `openPath(path, options)`

## 关键要求

- `popstate` 恢复过程中不能再次 `pushState`。
- 恢复失败时可以回退到 agent 根目录，但必须保持页面可用。
- 恢复逻辑不能破坏现有“按 agent 记住最近浏览路径”的机制。
- 浏览器后退顺序必须遵循全局导航栈，而不是某个 agent 的私有历史栈。

## 交付物

- 浏览器后退可回到上一个目录。
- 浏览器后退可回到上一个 agent 与其目录。
- 浏览器前进可重新回到之后的目录状态。

## 验收标准

- 从目录 A -> B -> C 后，浏览器后退可回到 B、A。
- 从 agent-1 切到 agent-2 后，浏览器后退可回到 agent-1 的原目录。
- `popstate` 恢复不会导致历史栈反复新增记录。

## 非目标

- 不在本任务中处理 `showHidden` 的历史恢复。
- 不在本任务中做视觉层面的导航提示增强。
