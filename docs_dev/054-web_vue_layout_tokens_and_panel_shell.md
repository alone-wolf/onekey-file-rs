# T54: Web Vue 布局 Token 化与面板壳体还原

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run typecheck`
  - `npm run build`

## 目标

在新前端中先还原与现版高度接近的整体布局、面板结构和基础样式变量，为后续迁移具体数据与交互提供稳定视觉骨架。

## 依赖

- `053-web_vue_auth_bootstrap_and_app_shell.md`
- `004-web_basic_features.md`
- `012-web_frontend_stack_migration.md`

## 范围

- 样式 token
- 页面总体布局
- 左侧面板壳体
- 顶部路径与过滤区壳体
- `Files` 主工作区壳体
- `Tasks` 面板壳体

## 建议改动

- `web-ui/src/styles/tokens.css`
- `web-ui/src/styles/base.css`
- `web-ui/src/styles/layout.css`
- `web-ui/src/styles/components.css`
- `web-ui/src/components/shell/AppShell.vue`
- `web-ui/src/components/shell/SidebarPanels.vue`
- `web-ui/src/components/shell/MainWorkspace.vue`
- `web-ui/src/components/tasks/TasksPanelShell.vue`

建议先抽取以下样式变量：

- 颜色
- 边框
- 圆角
- 阴影
- 面板 inset
- 标题字号
- 表格行高
- toolbar 按钮尺寸

## 关键要求

- 布局、密度、面板位置和滚动语义要尽量贴近现版。
- 页面高度必须固定为视口高度，`Files` 区域超长走内部滚动。
- `Agents`、`Directory Tree`、`Tasks` 面板保留折叠/展开壳体。
- 不要在本阶段引入新的设计语言或 UI 组件库风格。

## 交付物

- 与现版相似的页面结构骨架。
- 可复用的样式 token 和基础布局系统。

## 验收标准

- 新前端页面主分区已经清晰可见。
- 面板占位、标题、操作区和主工作区位置接近现版。
- 高度与滚动行为符合当前版本的纵向布局约束。

## 非目标

- 不在本任务中接入真实业务数据。
- 不在本任务中完成文件表格和任务列表细节。
