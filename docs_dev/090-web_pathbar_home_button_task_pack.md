# T90: Web PathBar Home 按钮任务包

## 状态

- [x] 已完成
- 完成时间: 2026-04-14
- 验证方式:
  - `cd web-ui && npm run typecheck`

## 目标

为 `web-ui` 的 `PathBar` 增加位于 `Up` 左侧的 `Home` 按钮，用于 push 导航到 `/agents`。

## 前置依赖

- `docs_plan/028-web_pathbar_home_button_plan.md`
- `docs_design/029-web_pathbar_home_button_design.md`
- `docs_design/028-web_pathbar_copy_edit_visibility_design.md`

## 交付物

- `ActionIcon` 新增 `home` 图标映射；
- `PathBar` 新增 `Home` 按钮；
- `Home` 点击后 push 导航到 `/agents`；
- 前端类型检查通过。

## 建议改动文件

- `web-ui/src/components/actionbar/ActionIcon.vue`
- `web-ui/src/components/pathbar/PathBar.vue`

## 实施步骤

1. 为 `ActionIcon` 增加 `home` 名称和图标映射；
2. 在 `PathBar` 中引入主页路径 helper；
3. 在 `Up` 左侧增加 `Home` 按钮；
4. 为当前已在 `/agents` 的场景增加禁用态；
5. 运行 `cd web-ui && npm run typecheck`。

## 联调要点

- 任意 root / directory 页面点击 `Home` 后进入 `/agents`；
- 浏览器后退应回到点击前页面；
- `/agents` 页面下 `Home` 按钮应禁用；
- `Up` 行为不受影响。

## 回归检查项

- `Copy` 仍只在编辑态显示；
- `Advanced Search` 仍保留现有禁用规则；
- 面包屑点击进入编辑态不回退；
- `Up` 按钮仍位于 `Home` 右侧。

## 验收标准

- `Home` 按钮出现在 `Up` 左侧；
- 点击后导航到 `/agents` 且写入历史栈；
- `cd web-ui && npm run typecheck` 通过。
