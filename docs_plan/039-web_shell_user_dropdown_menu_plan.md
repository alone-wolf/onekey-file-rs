# Web Shell Header User 下拉菜单规划

## 1. 背景

当前 `web-ui` 顶部右侧会话区直接平铺登录状态、用户名、`Settings` 与 `Log Out`。在顶部已经合并为 unified topbar 后，这种平铺方式会让右端显得更拥挤，也不符合用户希望参考群晖 Web 控制台的交互习惯。

本次目标是将“已登录用户相关信息和操作”从 header 右侧收纳到一个 `User` 按钮及其 dropdown menu 中，使顶部右端更聚焦，同时保留现有设置与退出能力。

## 2. 目标

- 在 header 右端提供一个统一的 `User` 按钮；
- 点击后弹出 dropdown menu，展示用户名、`Settings` 与 `Log Out`；
- 保持 `Tasks` 按钮继续独立，不与用户菜单混合；
- 收敛顶部右侧视觉复杂度，提升桌面管理台风格的一致性；
- 不修改现有鉴权、设置弹窗和退出逻辑本身。

## 3. 范围

### 3.1 本次纳入

- 记录本次用户需求到 `docs_issue/`；
- 规划 header 右侧会话区改为 `User` 按钮的结构方案；
- 规划 dropdown menu 的打开、关闭、定位与键盘交互；
- 规划用户名、`Settings`、`Log Out` 在菜单中的层级与视觉样式；
- 规划 `AppShell` 与新用户菜单组件的职责边界；
- 补充本次 `plan / design / dev` 文档。

### 3.2 本次不纳入

- 本次仅做方案规划，不直接进入代码实现；
- 不修改设置弹窗内容和保存逻辑；
- 不修改登录/退出接口与鉴权协议；
- 不调整 `Tasks` 按钮的数据逻辑；
- 不扩展头像上传、用户资料页或多账号切换能力。

## 4. 核心思路

### 4.1 用户入口收敛，不动底层能力

- `Settings` 仍调用 `ui.openSettingsDialog()`；
- `Log Out` 仍调用 `auth.logout()`；
- 仅改变会话入口的展示方式和交互承载点，不改底层业务逻辑。

### 4.2 推荐新增独立 `HeaderUserMenu` 组件

不建议把下拉菜单逻辑直接塞进 `AppShell.vue`。推荐抽出独立组件，如：

- `web-ui/src/components/shell/HeaderUserMenu.vue`

由它负责：

- `User` 按钮；
- dropdown 打开/关闭状态；
- 菜单定位；
- 点击外部关闭；
- `Escape` 关闭与焦点回退；
- `Settings` / `Log Out` 菜单项派发。

### 4.3 推荐保留 open mode 的轻量 fallback

本次需求明确针对“已登录用户的信息”。因此建议：

- `authEnabled === true` 时，显示 `User` 按钮和 dropdown；
- `authEnabled === false` 时，不强行显示伪用户菜单，可保留简化的 `Open mode` + `Settings` 入口。

这样既满足需求，也避免 open mode 下出现语义不清的用户菜单。

## 5. 实施顺序

1. 先在 `docs_design/` 明确 `HeaderUserMenu` 的组件边界、交互模型和定位方式；
2. 再在 `docs_dev/` 固化建议文件、实施步骤、联调点和回归范围；
3. 进入代码阶段时，先新增独立用户菜单组件；
4. 再改造 `AppShell` 右侧会话区，替换当前用户名 + `Settings` + `Log Out` 平铺布局；
5. 最后收口样式、断点行为、验证与默认一次 `code-review`。

## 6. 依赖关系

- 依赖 `web-ui/src/components/shell/AppShell.vue` 当前 header 右侧会话区结构；
- 依赖 `web-ui/src/composables/useAuth.ts` / auth store 提供 `displayUsername`、`authEnabled`、`loginPending` 与 `logout()`；
- 依赖 `web-ui/src/stores/ui.ts` 提供 `openSettingsDialog()`；
- 依赖 `@floating-ui/vue` 已在项目中存在，可直接复用做 dropdown 定位；
- 依赖现有 `components.css` 中 `context-menu` / `menu-button` 与 header 右侧按钮风格，作为菜单样式参考。

## 7. 风险与关注点

- 若继续把菜单状态放进全局 `ui store`，会让仅属于 header 的局部交互膨胀成全局状态；
- 若 dropdown 不处理点击外部关闭与 `Escape`，体验会比现有桌面式交互明显退化；
- 若直接复用右键 context menu 样式，可能语义上可用但视觉上不够像“账户菜单”；
- 中等宽度和小屏下，`User` 按钮、`Tasks` 按钮和路径区需要继续保持布局稳定；
- 需要避免 tooltip 与 dropdown 同时显示时的层级/遮挡问题。

## 8. 验收口径

- header 最右侧改为 `User` 按钮入口；
- 已登录状态下，用户名、`Settings`、`Log Out` 收纳进 dropdown menu；
- dropdown 具备点击外部关闭、`Escape` 关闭与基础键盘可达性；
- `Settings` 与 `Log Out` 的现有能力不回退；
- open mode 下仍有清晰的设置入口，不强制绑定到伪用户菜单；
- 后续实现阶段完成后，`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并把结论记录到 `docs_issue/`。
