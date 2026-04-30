# T100: Web Shell Header 与 PathBar Card 合并任务包

## 状态

- [x] 已完成
- 创建时间: 2026-04-15
- 完成时间: 2026-04-15
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run build`
  - `cd web-ui && npm run test`

## 目标

将 `web-ui` 顶部独立的 `shell header` 与 `PathBar` 卡片合并为一个统一的 top bar 容器，减少重复卡片装饰层，同时保留品牌、会话和路径导航的功能边界。

## 前置依赖

- `docs_issue/012-web_shell_header_pathbar_merge_issue.md`
- `docs_plan/038-web_shell_header_pathbar_merge_plan.md`
- `docs_design/039-web_shell_header_pathbar_merge_design.md`
- `web-ui/src/components/shell/AppShell.vue`
- `web-ui/src/components/shell/MainWorkspace.vue`
- `web-ui/src/components/pathbar/PathBar.vue`

## 交付物

- 统一顶部容器的组件结构调整；
- `PathBar` 的嵌入式形态；
- `MainWorkspace` 顶部职责收敛后的结构调整；
- 顶部 unified card 的响应式样式；
- 类型检查、构建、单测与静态审查记录。

## 建议改动文件

- `web-ui/src/components/shell/AppShell.vue`
- `web-ui/src/components/shell/MainWorkspace.vue`
- `web-ui/src/components/pathbar/PathBar.vue`
- `web-ui/src/components/pathbar/PathBarBody.vue`
- `web-ui/src/styles/layout.css`
- `web-ui/src/styles/components.css`

## 实施步骤

1. 确定 `PathBar` 的嵌入方案，优先评估拆分 `PathBarBody.vue`；
2. 调整 `AppShell`，让其承载统一顶部卡片；
3. 从 `MainWorkspace` 移除独立 `PathBar` 渲染；
4. 调整顶部样式，形成“主摘要区 + 导航区”的单卡片双分区结构；
5. 校验编辑态、面包屑、过滤框和 session actions 在不同断点下的布局；
6. 运行 `cd web-ui && npm run typecheck`；
7. 运行 `cd web-ui && npm run build`；
8. 运行 `cd web-ui && npm run test`；
9. 完成默认 `code-review` 并将结论写入 `docs_issue/`。

## 联调要点

- 检查 `PathBar` 编辑态输入框在嵌入顶部后焦点高亮是否正常；
- 检查 `Home`、`Up`、面包屑跳转与路径提交行为是否与当前一致；
- 检查 `Advanced Search` 与目录过滤输入框在中等宽度下是否可用；
- 检查 `Tasks`、`Settings`、`Logout` 与登录态展示在换行后是否仍清晰；
- 检查 logo / wordmark 与路径区合并后是否仍保有足够层级感。

## 验收标准

- 顶部只剩一个统一卡片；
- `PathBar` 不再以独立卡片形式存在；
- `MainWorkspace` 结构更聚焦于文件主工作区；
- 桌面、中等宽度、小屏三档下布局稳定；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过；
- `cd web-ui && npm run test` 通过；
- 完成默认 `code-review` 并将结论沉淀到 `docs_issue/`。
