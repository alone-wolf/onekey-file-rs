# Web Shell User 菜单项高度优化规划

## 1. 背景

当前 `HeaderUserMenu` 的 dropdown 已切换到头像 trigger，但菜单内 `Settings` 与 `Log Out` 操作项的高度偏小，点击面积与视觉节奏都略弱，和顶部整体较宽松的控制台风格不够一致。

## 2. 目标

- 提升用户菜单操作项的点击面积；
- 让 `Settings` 与 `Log Out` 的视觉高度更饱满；
- 保持现有 dropdown 的布局、状态和行为不变；
- 通过最小样式改动修复感知问题。

## 3. 范围

### 3.1 本次纳入

- 记录用户本次追加意见到 `docs_issue/`；
- 调整 `user-menu-item` 的高度、内边距、字号和图标尺寸；
- 验证 hover / danger / disabled 态不回退；
- 补充本次 `plan / design / dev` 文档。

### 3.2 本次不纳入

- 不改动 dropdown 定位与关闭逻辑；
- 不改动 trigger 样式；
- 不调整用户名摘要区结构；
- 不扩展新的菜单项或账户功能。

## 4. 核心思路

- 通过 `min-height` 明确菜单项基线高度；
- 增加垂直 `padding`，让按钮看起来更像完整菜单行；
- 提升文字字重与图标尺寸，使操作项层级更清晰；
- 保持颜色语义与 danger 状态不变。

## 5. 实施顺序

1. 先在 `docs_design/` 固化菜单项高度、字号和图标的目标口径；
2. 再在 `docs_dev/` 固化实施步骤与验证方式；
3. 进入代码阶段时调整 `components.css` 的 `user-menu-item` 相关样式；
4. 执行前端验证并完成默认一次 `code-review`。

## 6. 依赖关系

- 依赖 `web-ui/src/components/shell/HeaderUserMenu.vue` 的菜单项结构；
- 依赖 `web-ui/src/styles/components.css` 中 `user-menu-item` 与 `user-menu-item--danger` 样式定义；
- 依赖 `ActionIcon` 的通用 `action-icon` 尺寸体系。

## 7. 验收口径

- 菜单项高度提升后更易点击；
- 图标与文本垂直居中且层级更清楚；
- 现有菜单结构与交互不回退；
- `cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将结论写入 `docs_issue/`。
