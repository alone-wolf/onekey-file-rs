# Web Tree View 显示状态持久化记录

## 基本信息

- 记录时间：2026-04-15 14:22 +0800
- 记录来源：用户追加意见
- 涉及范围：`web-ui/src/stores/preferences.ts`、`web-ui/src/stores/ui.ts`、`web-ui/src/stores/preferences.test.ts`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：`Tree View` 左栏显隐状态应持久化到 `localStorage`，刷新页面后沿用用户最近一次的显示选择。

## 用户反馈

- 用户原话：`现在需要你把 TreeView 的显示状态保存到 localstorage 中`

## 问题描述

- 当前 `Tree View` 左栏显隐状态仅存在于 `ui store` 的内存状态中。
- 用户通过 `ActionBar` 隐藏或显示左栏后，刷新页面会回到默认显示态。
- 这会打断用户对工作区布局的个性化偏好，尤其是在频繁刷新或重新打开页面时。

## 修正方向

- 复用现有 `preferences store` 的 `localStorage` 持久化能力；
- 为 `Tree View` 左栏可见性增加独立布尔字段；
- `ui store` 初始化时读取该字段，并在切换显隐时统一回写；
- 不改动树节点展开/收起状态与现有按钮交互文案。

## 验收口径

- 首次进入页面时 `Tree View` 默认显示；
- 用户隐藏 `Tree View` 后刷新页面，左栏保持隐藏；
- 用户重新显示 `Tree View` 后刷新页面，左栏保持显示；
- `cd web-ui && npm run test` 通过；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
