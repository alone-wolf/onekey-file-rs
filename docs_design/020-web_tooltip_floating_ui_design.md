# Web UI Tooltip Floating UI 改造设计

本文件用于说明 `web-ui` 中 Tooltip 系统的重构方案，目标是在保留当前项目轻量、自定义样式体系的前提下，引入 `@floating-ui/vue` 作为统一定位引擎，解决当前 Tooltip 在边界、翻转、滚动容器与视口碰撞场景下表现僵硬的问题。

本次设计聚焦：

- 用最小依赖替换当前脆弱的手动定位实现
- 让 Tooltip 在接近屏幕边缘和容器边缘时自动避让
- 为后续 `Popover`、`ContextMenu`、`Dropdown` 等浮层能力预留统一底层
- 保持现有交互和视觉风格基本稳定，避免引入整套组件库

本次设计不追求：

- 一次性重构全部浮层组件
- 顺带引入大型 UI 组件库
- 改造所有全局状态管理结构
- 在本轮里加入复杂动画、富交互 tooltip 或可点击 popover

## 1. 当前问题分析

当前 Tooltip 相关实现主要位于：

- `web-ui/src/components/feedback/TooltipAnchor.vue`
- `web-ui/src/components/feedback/TooltipHost.vue`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/styles/components.css`

现状属于“目标元素 hover 时记录一个坐标点，再由全局 host 用固定偏移渲染”的方案，主要问题如下：

### 1.1 定位模型过于简化

当前 store 中仅记录：

- `label`
- `x`
- `y`
- `open`

这意味着 Tooltip 只知道“目标中心点”和“目标上边缘”，并不知道：

- Tooltip 自身尺寸
- 当前 placement
- 可视区域边界
- 滚动容器边界
- 是否需要翻转到下方/左右
- 是否需要沿边缘平移

因此只要目标靠近边缘，就容易出现显示不完整或视觉方向不合理的问题。

### 1.2 Host 使用固定 `transform`

当前样式里使用固定的向上偏移，等价于默认 Tooltip 永远在目标上方。即使上方空间不足，也不会自动切换到下方或侧边。

### 1.3 缺少自动更新能力

当前 Tooltip 显示后，如果发生下列场景，位置不会被可靠修正：

- 窗口尺寸变化
- 滚动容器滚动
- 外层布局变化
- 目标节点尺寸变化

### 1.4 store 里混入了过多定位细节

`ui` store 当前承担了 Tooltip 的瞬时定位状态，这种设计适合非常简单的全局提示，但不适合可扩展的浮层系统。定位应当尽量靠近组件层，由定位引擎动态计算。

### 1.5 `disabled` 语义需要重新定义

此前实现里把 `disabled` 近似等价成“完全不展示 Tooltip”，这对禁用按钮的可发现性并不友好。

实际交互中，用户在鼠标指向禁用按钮时，往往正需要通过 Tooltip 理解：

- 为什么当前按钮不可用
- 还缺少哪些前置条件
- 下一步应该做什么

因此在 Tooltip 系统中，`disabled` 不应再简单表示“禁用提示”，而应拆分为：

- 控件动作是否禁用
- Tooltip 说明是否可见

## 2. 目标能力

改造后 Tooltip 系统应具备以下能力：

- 默认按 `top` 显示，但空间不足时自动 `flip`
- 在视口边缘处自动 `shift`，避免内容溢出屏幕
- 在目标滚动、窗口缩放、布局变动时自动重算位置
- 支持统一的 `offset`
- 保持 Tooltip 样式由项目自定义 CSS 控制
- 保持 `hover` 与 `focus` 均可触发
- 正确处理 `disabled` 状态，并允许禁用按钮在 hover 时仍显示 Tooltip
- 为未来扩展到 `Popover/Dropdown/ContextMenu` 保留复用空间

## 3. 为什么选 `@floating-ui/vue`

本次不引入 `Element Plus`，主要原因不是单纯担心包体，而是：

- 当前项目的需求本质上是“浮层定位能力”，不是“整套组件库能力”
- 项目当前依赖较轻，保留自定义样式体系比接入组件库更自然
- `@floating-ui/vue` 提供的是无样式定位 primitive，更容易与现有 UI 融合
- 后续如果还要统一改造 `ContextMenu` 等浮层，可以直接复用相同底层

`@floating-ui/vue` 能直接提供：

- `flip`
- `shift`
- `offset`
- `autoUpdate`
- `size`
- `autoPlacement`（必要时）

它正好对应当前 Tooltip 系统缺失的能力。

## 4. 总体设计

## 4.1 组件结构

建议保留当前“Anchor + Host”的分层思路，但调整职责边界：

### A. `TooltipAnchor.vue`

职责：

- 管理触发元素引用
- 响应 hover / focus / leave / blur
- 把当前目标元素和文案传给 Tooltip 系统
- 处理禁用按钮的 tooltip 触发、延迟显示、关闭时机

不负责：

- 计算最终屏幕坐标
- 处理碰撞检测
- 直接操作样式 transform

### B. `TooltipHost.vue`

职责：

- 作为全局单例渲染容器
- 接收当前激活 tooltip 的 reference element 和 content
- 通过 `@floating-ui/vue` 计算浮层位置
- 渲染 Tooltip 内容、箭头和 `data-placement`

不负责：

- 决定哪个节点触发 tooltip
- 维护复杂全局业务状态

### C. `ui store`

职责收敛为：

- 是否打开
- 当前文本内容
- 当前引用元素（reference element）
- 基础显示/隐藏动作

不再保存：

- 预计算坐标
- placement 假设

## 4.2 数据模型

建议将当前 Tooltip 状态从：

- `open`
- `label`
- `x`
- `y`

调整为：

- `open`
- `label`
- `anchorEl: HTMLElement | null`
- 可选：`placement?: 'top' | 'bottom' | 'left' | 'right'`

其中 `anchorEl` 作为 `Floating UI` 的 reference element 输入，由定位引擎自行处理坐标与边界逻辑。

## 4.3 定位策略

第一阶段推荐使用：

- 默认 placement：`top`
- middleware：`offset(10) + flip() + shift({ padding: 8 })`
- 自动更新：`autoUpdate`
- 渲染位置：`position: fixed`
- 挂载位置：保留全局 host，必要时配合 `Teleport` 到 `body`

这样可以直接解决：

- 屏幕顶部空间不足时翻到底部
- 左右边缘时水平平移
- 页面滚动或尺寸变化时自动刷新

如果后续需要进一步强化，可加入：

- `size()`：限制宽度/高度并暴露可滚动区域
- `arrow()`：为箭头提供精确坐标
- `autoPlacement()`：在复杂场景下自动选边

## 4.4 边界策略

Tooltip 默认应以视口为主要边界，而不是某个局部滚动容器。这意味着：

- Tooltip 内容不应被局部 `overflow: hidden` 容器裁切
- 更适合挂到顶层渲染
- 定位依据仍来自目标元素实际位置

因此第一阶段建议保持全局 host，并让其最终渲染在较高层级。如果发现局部 stacking context 仍有干扰，再补充 `Teleport` 到 `body`。

## 4.5 交互策略

Tooltip 的交互规则建议保持简单稳定：

- `mouseenter` / `focusin` 打开
- `mouseleave` / `focusout` 关闭
- 禁用按钮在鼠标 hover 时仍应展示 Tooltip
- 禁用按钮是否支持键盘 focus，取决于原生控件能力；本轮至少保证 hover 场景成立
- 文案为空时不展示
- 打开其他浮层（如设置对话框、右键菜单）时自动关闭 Tooltip

### 4.5.1 禁用按钮的触发策略

由于原生 `button[disabled]` 对事件与焦点支持有限，Tooltip 触发应优先依赖外层包装节点，而不是禁用按钮本体。

建议规则如下：

- `TooltipAnchor` 始终作为 hover 触发节点
- 即使内部按钮处于禁用态，只要外层包装节点仍可接收 pointer hover，就允许显示 Tooltip
- 禁用按钮本身仍保持不可点击、不可执行动作
- 若后续需要表达更细粒度语义，可再增加“是否禁用 Tooltip”这一独立配置，而不是复用业务按钮的 `disabled`

可选增强，但本轮不强制：

- `showDelay` / `hideDelay`
- Esc 关闭
- 触屏降级策略

## 5. 分阶段实施方案

## 5.1 第一阶段：替换 Tooltip 定位内核

目标：在尽量少改调用方的前提下，用 `@floating-ui/vue` 替换当前手动坐标方案。

步骤：

1. 在 `web-ui` 中引入 `@floating-ui/vue`
2. 修改 `ui` store 的 tooltip 状态结构，移除 `x/y`，新增 `anchorEl`
3. 更新 `showTooltip()`，改为保存目标元素引用
4. 重写 `TooltipHost.vue`，使用 `useFloating()` + `flip/shift/offset/autoUpdate`
5. 更新 `TooltipAnchor.vue`，收敛禁用态与 Tooltip 可见性的触发语义
6. 微调样式，兼容新的 placement 数据

验收标准：

- 靠近顶部时 Tooltip 自动翻到下方
- 靠近左/右边缘时 Tooltip 不被截断
- 页面滚动和窗口 resize 后位置仍正确
- 当前所有 Tooltip 调用方无需大改即可继续工作

## 5.3 第三阶段：补齐禁用按钮 Tooltip 可见性

目标：让已禁用按钮在鼠标指向时仍能显示 Tooltip，同时不影响按钮禁用语义。

步骤：

1. 调整 `TooltipAnchor.vue`，移除“`disabled` 时直接不展示 Tooltip”的逻辑
2. 让外层包装节点继续承担 hover 触发职责
3. 检查是否需要补充包装节点样式，确保禁用按钮周围 hover 区域稳定
4. 回归验证顶部工具按钮、路径栏按钮、文件操作按钮的禁用态 Tooltip

验收标准：

- 被禁用按钮在 hover 时可见 Tooltip
- Tooltip 仍具备 `flip / shift / autoUpdate` 能力
- 按钮禁用行为不回退
- 非禁用按钮行为保持稳定

## 5.2 第二阶段：补齐可复用浮层基础设施（可选）

如果第一阶段验证良好，可以继续抽象：

- `useFloatingLayer()` composable
- `FloatingLayerHost` 基础容器
- 将 `ContextMenu` 也迁移到同一定位引擎

但这不纳入本轮必做范围。

## 6. 预期改动文件

预计会涉及以下文件：

- `web-ui/package.json`
- `web-ui/package-lock.json`
- `web-ui/src/stores/ui.ts`
- `web-ui/src/components/feedback/TooltipAnchor.vue`
- `web-ui/src/components/feedback/TooltipHost.vue`
- `web-ui/src/styles/components.css`
- `docs_dev/*tooltip*.md`
- 如有需要：`web-ui/src/App.vue` 或顶层挂载文件

本轮尽量不改动 Tooltip 的业务调用点，以控制改造范围。

## 7. 风险与注意事项

### 7.1 DOM 引用进入 store 的边界

把 `HTMLElement` 放入 store 对当前场景是可接受的，因为 Tooltip 本身就是纯前端瞬时 UI 状态，不涉及持久化或跨端同步。

但需要注意：

- 仅用于当前渲染周期的瞬时引用
- 元素销毁后要在关闭逻辑中及时清空

### 7.2 样式层级与 stacking context

如果某些区域存在较复杂的 stacking context，可能仍需要通过 `Teleport` 到 `body` 来彻底避免被遮挡。本轮先观察现有全局 host 是否已足够。

### 7.3 依赖安装与锁文件更新

由于项目当前使用 `npm` 且存在 `package-lock.json`，引入新依赖后需要同步更新锁文件，并在本地执行至少一次类型检查或构建验证。

## 8. 验收清单

完成后至少应验证以下场景：

- 顶部导航按钮 Tooltip 在窗口顶部附近正常翻转
- 左侧树面板按钮 Tooltip 靠边时不溢出
- 表格工具栏按钮在窄窗口下仍可完整显示 Tooltip
- 键盘 focus 到按钮时 Tooltip 正常显示
- `disabled` 的按钮在鼠标指向时仍显示 Tooltip
- 打开对话框或右键菜单时 Tooltip 会关闭

## 9. 本轮实施结论

本轮实施将采用“最小侵入接入 `@floating-ui/vue`”的方式：

- 不引入 `Element Plus`
- 不重做全部浮层组件
- 先把现有 Tooltip 系统替换为真正具备碰撞检测与自动翻转的实现

这样可以用较小改造面，彻底解决当前 Tooltip 在屏幕边缘和容器边界处表现僵硬的问题，并为后续浮层体系升级打下基础。
