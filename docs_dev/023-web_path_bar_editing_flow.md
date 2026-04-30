# T23: Web 路径栏编辑态与提交流程

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `node --check web/static/app.js`

## 目标

在统一路径栏骨架完成后，为其补上完整的编辑态交互，包括进入编辑态、草稿维护、提交、取消、失焦恢复和输入校验，并确保这些行为与现有导航历史模型兼容。

## 依赖

- `022-web_path_bar_shell_unification.md`
- `021-web_navigation_entrypoint_unification.md`
- `006-web_path_bar_interaction.md`

## 范围

- 实现展示态进入编辑态的多入口。
- 维护 `draftPath`、`lastCommittedPath`、`isComposing` 等局部状态。
- 接入 `Enter`、`Esc`、`Blur`、`Cmd/Ctrl + L` 等核心编辑交互。
- 提交后复用现有 `navigateToPath()` 完成目录切换。
- 增加基础路径校验与失败时的就地错误显示。

## 建议改动

- `web/static/app.js`
- `web/static/index.html`
- `web/static/style.css`

建议新增或补强：

- `handlePathBarKeydown()`
- `handlePathBarSubmit()`
- `setPathBarError()`
- `clearPathBarError()`

建议覆盖的进入编辑态入口：

- 点击路径栏空白处
- 点击编辑图标
- `Cmd/Ctrl + L`

## 关键要求

- 进入编辑态时应自动填入当前完整路径并默认全选。
- `Enter` 只在非输入法组合态下提交。
- `Esc` 必须恢复到展示态且不改变当前目录。
- 路径无效、无权限或 agent 不可用时，必须保留编辑态并显示错误。
- 仅切换编辑态、取消编辑、失焦恢复不得写入浏览器历史。
- 成功提交后，仍然必须通过已有 `openPath(..., { history })` 路径写入历史。

## 交付物

- 可用的路径栏编辑态。
- 完整的草稿路径与提交流程。
- 基础错误提示和输入校验。

## 验收标准

- 用户可以从展示态切换到编辑态并输入完整路径。
- 输入有效绝对路径并回车后，页面能成功跳转并恢复展示态。
- 输入无效路径后，页面不会跳走，也不会新增历史记录。
- 用户按 `Esc` 或失焦时，路径栏能恢复展示态且保留当前目录。

## 非目标

- 不在本任务中完成视觉收口和窄屏适配。
- 不在本任务中引入新的前端路由或独立历史机制。
