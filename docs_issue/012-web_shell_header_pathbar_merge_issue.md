# Web Shell Header 与 PathBar Card 合并需求记录

## 基本信息

- 记录时间：2026-04-15 14:49 +0800
- 记录来源：用户新增需求
- 涉及范围：`web-ui/src/components/shell/AppShell.vue`、`web-ui/src/components/shell/MainWorkspace.vue`、`web-ui/src/components/pathbar/PathBar.vue`、`web-ui/src/styles/layout.css`、`web-ui/src/styles/components.css`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：需要规划如何将当前独立的 `PathBar` 卡片与顶部 `shell header` 合并为统一的顶部信息区。

## 用户反馈

- 用户原话：`现在规划一下如何将 pathbar card 和 shell header 合并`

## 需求描述

- 当前 `web-ui` 顶部由两个相邻但独立的块组成：
  - `AppShell` 中的 `shell-header`
  - `MainWorkspace` 中的 `PathBar` 卡片
- 这会带来双层卡片边框、双份纵向间距和视觉分割，顶部信息层级偏碎。
- 品牌、会话信息、路径导航、搜索和过滤属于同一“顶部工作区上下文”，适合收敛到统一容器中表达。

## 处理方向

- 将 `shell header` 与 `PathBar` 的外层卡片合并为单一 top bar 容器；
- 保留品牌/会话操作 与 路径导航/搜索过滤 的逻辑分区，但不再分别占据两个独立卡片；
- 调整组件边界，使 `PathBar` 能作为嵌入式内容挂入顶部容器，而不是始终自带卡片外壳；
- 保证桌面端与小屏断点下顶部区域依然清晰、稳定、可操作。

## 验收口径

- 顶部只保留一个统一的卡片级容器；
- `PathBar` 不再单独渲染外层卡片阴影和边框；
- 品牌区、会话区、路径区、过滤区在默认宽度下层级清晰；
- 中等宽度和小屏宽度下不出现异常换行、横向溢出或按钮挤压；
- 后续进入实现阶段后，`cd web-ui && npm run typecheck`、`cd web-ui && npm run build`、`cd web-ui && npm run test` 应通过。
