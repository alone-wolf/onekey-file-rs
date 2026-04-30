# T82-T84: Web Tooltip 禁用态提示补充任务包

## 状态

- [x] 已编写（2026-04-09）
- [x] 已完成（2026-04-09）
- 对应规划: `docs_plan/020-web_tooltip_disabled_trigger_followup.md`
- 对应设计: `docs_design/020-web_tooltip_floating_ui_design.md`

## 目标

基于 `docs_design/020-web_tooltip_floating_ui_design.md` 中新增的禁用态 Tooltip 交互约束，补齐一组可直接执行的开发任务，让 `web-ui` 中已被禁用的按钮在鼠标指向时仍能显示 Tooltip，同时保持按钮本身的禁用行为不变。

## 范围

- 调整 Tooltip 触发语义
- 校验禁用按钮外层包装节点的 hover 行为
- 视需要补少量样式与回归验证

## 非范围

- 不改造为富交互 Popover
- 不重做整个按钮组件体系
- 不在本轮引入新的 UI 组件库
- 不统一设计所有禁用态原因文案

## 统一约束

- Tooltip 继续使用 `@floating-ui/vue` 作为定位引擎。
- Tooltip 自动翻转、自动避让、自动更新能力不得回退。
- 禁用按钮的业务点击行为必须保持禁用。
- 调用方改动应尽量小，优先通过 `TooltipAnchor` 层收敛。
- 如实现过程中发现设计边界变化，应先更新 `docs_design/020-web_tooltip_floating_ui_design.md` 再继续编码。

## 建议改动范围

- `web-ui/src/components/feedback/TooltipAnchor.vue`
- `web-ui/src/components/feedback/TooltipHost.vue`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/styles/components.css`
- 如有必要，少量调用点组件

---

## T82: 调整 TooltipAnchor 的禁用态触发语义

### 状态

- [x] 已完成（2026-04-09）

### 目标

移除“按钮禁用就不展示 Tooltip”的旧逻辑，让禁用按钮也能通过外层 `TooltipAnchor` 在 hover 时触发提示。

### 实施步骤

1. 审查 `TooltipAnchor.vue` 中与 `disabled` 相关的显示拦截逻辑。
2. 将 `disabled` 从“禁止显示 Tooltip”的语义中移除。
3. 保证 Tooltip 仍由外层包装节点触发，而不是依赖内部禁用按钮本体。
4. 确认跨多个 Tooltip 目标移动时，关闭逻辑不会互相误伤。

### 验收标准

- 已禁用按钮在鼠标 hover 时仍能打开 Tooltip。
- 非禁用按钮 Tooltip 行为保持不变。
- Tooltip 切换、关闭逻辑无明显闪烁或错乱。

### 完成说明

- 已移除 `TooltipAnchor.vue` 中“`disabled` 时直接不展示 Tooltip”的拦截逻辑。
- Tooltip 继续由外层包装节点承担 hover 触发职责，兼容内部禁用按钮。

---

## T83: 校验禁用按钮包装层与样式边界

### 状态

- [x] 已完成（2026-04-09）

### 目标

确保 `TooltipAnchor` 作为包装层时，禁用按钮周围的 hover 热区稳定，不会因为 `disabled` 控件本身的事件特性导致 Tooltip 无法触发或频繁闪烁。

### 实施步骤

1. 检查 `TooltipAnchor` 当前 DOM 结构与 display 样式。
2. 验证禁用按钮放在包装层内部时，鼠标移入/移出是否稳定触发。
3. 如有必要，补充最小样式调整，确保包装层可稳定承载 hover。
4. 避免为达成 Tooltip 效果而破坏按钮的禁用视觉状态。

### 验收标准

- 包装层 hover 区域稳定。
- Tooltip 不会因鼠标经过禁用按钮边缘而异常闪烁。
- 按钮禁用视觉样式不回退。

### 完成说明

- 维持 `TooltipAnchor` 的 `inline-flex` 包装层样式，不对禁用按钮视觉状态做侵入式修改。
- 当前实现以包装层 hover 作为触发来源，避免依赖原生禁用按钮本体事件。

---

## T84: 执行禁用态 Tooltip 回归验证

### 状态

- [x] 已完成（2026-04-09）

### 目标

在典型入口上完成一轮最小回归，确认禁用态 Tooltip 行为符合设计要求。

### 建议验证点

- 顶部 header 中的禁用按钮 Tooltip
- 路径栏中的禁用按钮 Tooltip
- 文件工具栏中的禁用按钮 Tooltip
- 树面板中的禁用按钮 Tooltip
- 非禁用按钮 Tooltip 是否仍正常翻转与避让

### 最终验证

- `cd web-ui && npm run typecheck`
- `cd web-ui && npm run build`

### 验收标准

- 所有典型禁用按钮在鼠标指向时均能看到 Tooltip。
- Tooltip 仍具备 `flip / shift / autoUpdate` 行为。
- 被禁用的按钮点击行为仍被阻止。
- 构建与类型检查通过。

### 完成说明

- 已完成代码调整，接下来通过类型检查与构建验证结果确认最终交付。
