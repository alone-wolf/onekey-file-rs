# Web Shell Header User 菜单头像 Trigger 规划

## 1. 背景

当前 `web-ui` 已将用户名、`Settings` 与 `Log Out` 收纳到 `User` dropdown menu 中，但 trigger 仍使用文字按钮。用户希望继续优化为头像（或头像 icon）风格的 `IconButton`，使顶部右侧更简洁，也更贴近现代管理台和桌面式 Web 控制台的视觉习惯。

## 2. 目标

- 将 `HeaderUserMenu` 的 trigger 从文字按钮改为头像 icon button；
- 保留现有 dropdown 内容、定位和交互；
- 让右上角视觉更轻、更现代；
- 不影响 open mode fallback、`Tasks` 按钮和现有设置/退出逻辑。

## 3. 范围

### 3.1 本次纳入

- 记录本次用户需求到 `docs_issue/`；
- 规划头像 icon trigger 的图标、尺寸、状态和可访问性；
- 规划 `HeaderUserMenu` trigger 模板调整；
- 规划 `ActionIcon` 中头像图标映射；
- 补充本次 `plan / design / dev` 文档。

### 3.2 本次不纳入

- 不引入真实头像上传或头像资源加载；
- 不修改 dropdown 内容结构；
- 不修改 `Settings` / `Log Out` 逻辑；
- 不扩展账户页、资料页或头像裁剪能力。

## 4. 核心思路

- trigger 从“文字胶囊按钮”收敛为“头像 icon button”；
- 继续沿用当前 `HeaderUserMenu` 的局部状态和 `floating-ui` 定位；
- 使用通用用户头像图标作为占位，不引入真实头像资源链路；
- 通过 `aria-label` 和可选 tooltip 弥补纯图标按钮的可读性。

## 5. 实施顺序

1. 先在 `docs_design/` 明确 trigger 图标选型、尺寸和激活态；
2. 再在 `docs_dev/` 固化改动文件、实施步骤和验证口径；
3. 进入代码阶段时，先为 `ActionIcon` 增加用户头像图标；
4. 再调整 `HeaderUserMenu` 的 trigger 模板和样式；
5. 最后执行验证并完成默认一次 `code-review`。

## 6. 依赖关系

- 依赖 `web-ui/src/components/shell/HeaderUserMenu.vue` 当前 trigger 与 dropdown 结构；
- 依赖 `web-ui/src/components/actionbar/ActionIcon.vue` 的统一图标映射；
- 依赖 `web-ui/src/styles/components.css` 中 `icon-button` 基础样式与当前用户菜单样式；
- 依赖 `@floating-ui/vue` 与当前菜单逻辑，无需额外调整。

## 7. 风险与关注点

- 纯图标 trigger 若缺少 `aria-label`，可访问性会回退；
- 如果头像 icon 的按钮态过弱，可能不够像可点击入口；
- 需要保证打开态和 hover 态仍然清晰；
- 需要确认 tooltip 与 dropdown 共存时不会造成交互干扰。

## 8. 验收口径

- 用户菜单 trigger 改为头像 icon button；
- dropdown 打开/关闭和定位逻辑不回退；
- `Settings` 与 `Log Out` 菜单行为不回退；
- trigger 的 hover / focus / open 状态清晰；
- 后续实现阶段完成后，`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将结论写入 `docs_issue/`。
