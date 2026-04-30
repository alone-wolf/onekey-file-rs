# Web Shell Header User 下拉菜单设计

## 1. 设计目标

本设计用于把 `web-ui` 顶部右侧已登录用户相关信息，从当前平铺展示方式改为“`User` 按钮 + dropdown menu”模式，接近群晖 Web 管理台的右侧用户入口心智，同时控制改动边界，不影响既有设置与退出逻辑。

核心目标：

- 收敛顶部右侧会话信息；
- 让用户名、`Settings`、`Log Out` 进入统一用户菜单；
- 保留 `Tasks` 为独立按钮；
- 让 dropdown 的交互、定位与可访问性足够稳健。

## 2. 推荐结构

### 2.1 右侧结构分层

header 右侧推荐调整为：

- `Tasks` 按钮
- `HeaderUserMenu`

其中：

- `Tasks` 继续保持独立图标入口；
- `HeaderUserMenu` 作为用户相关信息和操作的唯一入口；
- 现有 header 中平铺的：
  - 登录状态文案；
  - 用户名；
  - `Settings` 图标按钮；
  - `Log Out` 图标按钮；
  将被 `HeaderUserMenu` 替代。

## 3. 组件设计

### 3.1 新增 `HeaderUserMenu.vue`

推荐新增：

- `web-ui/src/components/shell/HeaderUserMenu.vue`

职责：

- 渲染右侧 `User` 按钮；
- 管理 dropdown 的本地打开状态；
- 管理菜单 anchor 与浮层定位；
- 处理点击外部关闭、`Escape` 关闭、焦点回退；
- 响应点击 `Settings` 与 `Log Out`。

### 3.2 `AppShell` 职责

`AppShell` 仅负责：

- 在 `session-actions` 中放置 `Tasks` 按钮；
- 在其右侧挂载 `HeaderUserMenu`；
- 保持 header 主体结构不被 dropdown 交互细节污染。

### 3.3 不建议放入 `ui store`

`User` 菜单只属于 header 局部交互，推荐使用组件本地状态：

- `menuOpen`
- `referenceEl`
- `floatingEl`

不建议放进 `ui store`，原因：

- 不需要跨组件共享；
- 状态短生命周期、局部性强；
- 放进全局 store 会增加无谓复杂度。

## 4. 交互设计

### 4.1 Trigger

`User` 按钮建议为带文案的轻量按钮，而不是纯图标按钮：

- 文案：`User`
- 可选指示：右侧带一个 chevron

这样更贴近用户提出的“有一个 User 按钮显示在 header 右端”的描述。

### 4.2 Dropdown 内容

dropdown 内建议分两段：

1. 身份信息区
   - 标题可为 `Signed in as`
   - 主内容显示当前用户名
2. 操作区
   - `Settings`
   - `Log Out`

其中用户名建议为只读展示项，而不是可点击按钮。

### 4.3 打开 / 关闭行为

建议支持：

- 点击 `User` 按钮切换打开/关闭；
- 点击菜单外部关闭；
- `Escape` 关闭菜单并把焦点还给触发按钮；
- 点击 `Settings` / `Log Out` 后先关闭菜单，再执行对应动作；
- `loginPending` 时禁用 `Log Out` 项，避免重复操作。

### 4.4 键盘与语义

建议：

- trigger 使用 `button`；
- dropdown 使用 `role="menu"`；
- 操作项使用 `button` + `role="menuitem"`；
- 用户名展示项使用普通容器，不伪装为 menuitem；
- 至少保证 Tab 导航、Enter/Space 打开和 Escape 关闭。

## 5. 定位设计

### 5.1 推荐复用 `@floating-ui/vue`

项目已存在 `@floating-ui/vue`，且 tooltip 已在使用。用户菜单推荐复用同一套定位能力：

- `placement: "bottom-end"`
- `strategy: "fixed"`
- `middleware`
  - `offset(8)`
  - `flip()`
  - `shift()`

这样可以避免：

- 窗口边缘溢出；
- 小屏下菜单被裁切；
- header 内相对定位在滚动容器里出现偏差。

### 5.2 Teleport

建议将 dropdown `Teleport` 到 `body`，与 tooltip / dialog 一样成为顶层浮层：

- 降低父级 `overflow` 的干扰；
- 统一层级管理；
- 便于后续扩展点击外部关闭与 z-index。

## 6. 样式设计

### 6.1 Trigger 样式

新增类似：

- `.user-menu-trigger`
- `.user-menu-trigger-label`
- `.user-menu-trigger-icon`

风格建议：

- 与 header 现有 `icon-button` 视觉兼容；
- 但改为更像“账户入口”的胶囊按钮；
- hover / focus 态保持与现有 topbar 控件一致。

### 6.2 Dropdown 样式

新增类似：

- `.user-menu`
- `.user-menu-summary`
- `.user-menu-summary-label`
- `.user-menu-summary-value`
- `.user-menu-item`
- `.user-menu-item--danger`

建议不要直接复用 `.context-menu` 命名，而是做轻量变体：

- 视觉上同属浮层菜单；
- 语义上明确是用户菜单，不与右键菜单混用。

## 7. open mode 取舍

本次需求聚焦“已登录用户”。因此推荐：

- `authEnabled === true`
  - 显示 `HeaderUserMenu`
- `authEnabled === false`
  - 不显示 `HeaderUserMenu`
  - 保留现有或等价的 `Open mode` + `Settings` 轻量入口

这样可以避免“没有登录用户却仍展示 User 菜单”的语义冲突。

## 8. 验收标准

- 已登录状态下，header 最右侧显示 `User` 按钮；
- 点击后打开 dropdown，并显示用户名、`Settings`、`Log Out`；
- `Settings` 仍打开现有设置对话框；
- `Log Out` 仍执行现有退出流程；
- dropdown 支持点击外部关闭与 `Escape` 关闭；
- `Tasks` 按钮继续独立存在；
- open mode 下仍有清晰设置入口；
- 后续实现阶段完成后，`npm run typecheck`、`npm run build`、`npm run test` 通过；
- 完成默认 `code-review` 并将审查结论保存到 `docs_issue/`。
