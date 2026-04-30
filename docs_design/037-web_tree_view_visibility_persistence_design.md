# Web Tree View 显示状态持久化设计

## 1. 设计目标

本次设计在不改变现有 `Tree View` 交互入口的前提下，为左栏显隐状态增加持久化能力，让用户刷新页面后仍能看到上次保留的布局状态。

## 2. 存储设计

沿用 `preferences store` 现有单键 JSON 存储方案，在 `onekey-files:web-ui:preferences` 下新增字段：

- `treeViewPanelVisible?: boolean`

字段规则：

- 缺省值为 `true`，兼容旧数据；
- 仅接受布尔值，非法值回退到默认值；
- 与 `previewPanelVisible`、文件大小单位、时间格式共同由 `preferences store` 统一序列化。

## 3. 状态流转设计

### 3.1 初始化

`ui store` 初始化时从 `preferences.treeViewPanelVisible.value` 读取初始值，代替硬编码 `true`。

### 3.2 更新

`setTreeViewPanelVisible(visible)` 在更新内存态后，同步调用 `preferences.setTreeViewPanelVisible(visible)`，保证：

- `ActionBar` 点击切换时自动落盘；
- 任何未来显式调用 `setTreeViewPanelVisible()` 的场景都能自动持久化；
- `toggleTreeViewPanel()` 继续只负责派发到统一 setter。

## 4. 测试设计

为 `preferences store` 增加最小单测，验证：

- 缺省时 `treeViewPanelVisible` 为 `true`；
- 写入 `false` 后会同步更新 `localStorage`；
- 重新加载模块后能从 `localStorage` 读回 `false`。

## 5. 边界与取舍

- 不把持久化逻辑直接写进组件，避免多个入口重复读写 `localStorage`；
- 不把树节点展开状态一起纳入本次改动，避免一次需求混入不同粒度的偏好语义；
- 不新增独立 storage key，沿用现有偏好对象，减少迁移和维护成本。

## 6. 验收标准

- `ui store` 初始 `Tree View` 可见性来自 `preferences store`；
- 任意入口切换 `Tree View` 可见性后会写入 `localStorage`；
- 旧用户本地无该字段时默认显示 `Tree View`；
- `npm run test`、`npm run typecheck` 与 `npm run build` 通过。
