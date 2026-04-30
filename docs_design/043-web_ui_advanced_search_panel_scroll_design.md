# Web UI 高级搜索面板滚动化设计

## 1. 设计目标

本设计用于修复 `AdvancedSearchDialog` 在视口高度不足时内容显示不全的问题。目标是在不改动搜索字段和业务逻辑的前提下，让弹窗主体获得稳定的纵向滚动能力，并保持头部说明与底部主操作始终可达。

## 2. 现状分析

当前高级搜索弹窗基于通用 `dialog-card` 样式扩展，仅设置了 `width: min(680px, 100%)`。弹窗主体 `settings-dialog-body` 采用普通网格流式布局，没有：

- 对卡片整体的最大高度约束；
- 对表单主体区域的 `overflow-y` 管理；
- 针对小屏 / 小高度场景的布局收敛策略。

结果是当内容高度超过视口可用空间时，弹窗整体会超出可见区域，底部字段和操作按钮可能被遮挡。

## 3. 设计方案

### 3.1 卡片层：限制最大高度

对 `advanced-search-dialog-card` 单独增加：

- 视口内最大高度约束，例如 `max-height: calc(100dvh - 48px)`；
- `display: flex` 与 `flex-direction: column`；
- `overflow: hidden`，确保滚动发生在卡片内部且不破坏圆角。

这样可以把弹窗始终限制在遮罩可视范围内，同时为内部滚动区域提供可靠边界。

### 3.2 内容层：主体独立滚动

对高级搜索弹窗内的 `settings-dialog-body` 单独增加：

- `flex: 1 1 auto`；
- `min-height: 0`；
- `overflow-y: auto`。

这样 header 与 footer 保持在卡片固定位置，只有条件表单区域负责纵向滚动，用户在滚动查看字段时始终能看到底部操作按钮。

### 3.3 窄屏层：表单网格收敛

在小屏断点下，将 `search-dialog-grid` 从双列调整为单列，并让 `search-dialog-grid-span-2` 退化为默认跨列。这样可以避免较窄屏幕中输入框被压缩过度，同时与纵向滚动方案配合。

## 4. 方案取舍

- 不修改 `AdvancedSearchDialog.vue` 模板结构：当前模板已经天然具备 header / body / footer 分层，只需通过样式完成布局修复。
- 不对所有弹窗统一加滚动：本次问题集中在高级搜索，优先对 `advanced-search-dialog-card` 做局部增强，降低对 `SettingsDialog` 等既有弹窗的回归风险。
- 不把整个遮罩层改为滚动容器：用户诉求是“panel 可以上下滚动”，优先保证滚动发生在面板内容区，更符合桌面式对话框体验。

## 5. 验收标准

- `advanced-search-dialog-card` 在小高度视口内仍保持完整可见；
- 弹窗表单主体可滚动访问全部字段，footer 中 `Cancel` / `Search` 不随内容滚动离开视野；
- 小屏下搜索字段布局保持可读，不出现明显横向挤压；
- 不引入模板逻辑改动，现有关闭与提交流程保持不变；
- `cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 通过。
