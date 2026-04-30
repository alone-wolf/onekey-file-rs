# Web Shell Header User 菜单头像 Trigger 设计

## 1. 设计目标

本设计用于把 `HeaderUserMenu` 的 trigger 从文字 `User` 按钮收敛为头像 icon button，在不改变菜单逻辑的前提下，让顶部右侧用户入口更现代、更轻量。

核心目标：

- 用头像图标替换文案 trigger；
- 保留当前 dropdown 的内容、定位和关闭行为；
- 让 trigger 更贴近现代 Web 管理台账户入口；
- 保证纯图标场景下的可访问性。

## 2. 图标方案

### 2.1 图标选型

推荐在 `ActionIcon` 中新增：

- `user`

图标实现建议使用 `CircleUserRound` 或等价的圆形用户头像图标。原因：

- 比单纯 `User` 线框更像“头像占位”；
- 自带圆形轮廓，适合 icon button 语义；
- 与顶部现有线性图标风格兼容。

## 3. Trigger 设计

### 3.1 结构

trigger 改为单一 icon button：

- 仅显示头像图标；
- 不再显示 `User` 文案；
- 不再单独显示 chevron；
- 通过按钮 active 态表达“菜单已打开”。

### 3.2 可访问性

纯图标按钮必须补齐：

- `aria-label="Open user menu"` 或等价语义；
- 可选 tooltip，例如 `User menu`；
- `aria-expanded` / `aria-controls` / `aria-haspopup="menu"` 继续保留。

## 4. 样式设计

### 4.1 按钮尺寸

建议沿用 header 图标按钮基线尺寸：

- `42px * 42px`

但视觉上更偏头像入口，可做以下微调：

- 更圆的外轮廓，例如 `border-radius: 999px`；
- 图标略大于普通 action icon；
- 打开态用浅蓝背景 + accent 边框强调。

### 4.2 图标样式

- 图标尺寸约 `20px`；
- 默认色与 header 其他按钮一致；
- 打开态可切为 accent 色；
- 不额外引入真实头像图片，以免增加状态和资源复杂度。

## 5. 交互保持

本次仅调整 trigger，不改以下内容：

- dropdown `bottom-end` 定位；
- 点击外部关闭；
- `Escape` 关闭；
- 点击 `Settings` / `Log Out` 后关闭菜单；
- 菜单内用户名展示。

## 6. 取舍说明

- 不使用真实头像：当前没有头像来源，引入只会增加无关复杂度；
- 不保留 chevron：头像按钮本身已足够表达“账户入口”，同时打开态背景可以补足状态提示；
- 不新增全局状态：仍沿用 `HeaderUserMenu` 的局部状态设计。

## 7. 验收标准

- trigger 为头像 icon button，而不是文字按钮；
- 打开态、hover 态、focus 态清晰；
- aria 和菜单语义不回退；
- dropdown 内容和交互逻辑不回退；
- 后续实现阶段完成后，`npm run typecheck`、`npm run build`、`npm run test` 通过；
- 完成默认 `code-review` 并将结论保存到 `docs_issue/`。
