# Web PathBar Home 按钮设计

## 1. 设计目标

本设计用于在 `PathBar` 中补充一个直达资源主页的入口，降低用户从深层目录返回 `/agents` 的操作成本。

核心目标：

- 在 `Up` 左侧增加 `Home` 图标按钮；
- 点击后稳定跳转到 `/agents`；
- 该跳转进入导航历史栈，而不是静默替换当前记录；
- 与当前 `PathBar` 左到右的操作模型保持一致。

## 2. 交互设计

### 2.1 按钮位置

按钮顺序调整为：

- `Home`
- `Up`
- 路径展示 / 编辑区域
- 右侧内联动作
- 目录过滤输入

这样可以让“回主页”和“回上级”形成一组前置导航动作。

### 2.2 按钮行为

`Home` 点击后调用导航 store，目标路径固定为 `/agents`。

设计约束：

- 使用 `navigateToPath(buildAgentsHomePath())`；
- 不传入 `history: replace` 或 `history: silent`；
- 因此复用 `navigateToPath()` 默认的 `push` 行为，将 `/agents` 写入历史栈。

### 2.3 禁用策略

当当前路径已经是 `/agents` 时，`Home` 按钮禁用。

原因：

- 避免无意义重复 push；
- 与 `writeNavigationHistory()` 对相同路径不重复 push 的策略一致；
- 向用户明确当前已位于主页。

## 3. 视觉设计

- 复用现有 `pathbar-action` 按钮尺寸和样式；
- 复用 `TooltipAnchor`，提示文案为 `Home`；
- 图标由 `ActionIcon` 新增 `home` 名称映射；
- 不新增特殊颜色，保持与 `Up` 同级。

## 4. 边界与取舍

- 不新增独立 `goHome()` store 方法，避免在当前需求下扩散 API；
- 不把 `Home` 合并进面包屑首段，保持直达动作与路径表达分离；
- 不在 `/agents` 页面隐藏按钮，只做禁用，维持布局稳定。

## 5. 验收标准

- `Home` 按钮位于 `Up` 左侧；
- 点击 `Home` 后路径变为 `/agents`；
- 同一次会话内点击 `Home` 后执行浏览器后退，可返回此前路径；
- `npm run typecheck` 通过。
