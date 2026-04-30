# T57: Web Vue 文件操作、预览与右键菜单迁移

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run typecheck`
  - `npm run build`

## 目标

将现版文件管理中的主要操作入口迁移到新前端，包括 action bar、右键菜单、核心文件操作弹窗和基础预览能力。

## 依赖

- `056-web_vue_navigation_pathbar_and_history.md`
- `015-web_toolbar_and_dialogs.md`
- `017-web_preview_and_polish.md`
- `032-web_hash_task_flow.md`

## 范围

- `ActionBar`
- 右键菜单
- 上传
- 下载
- 新建文件夹
- 重命名
- 移动
- 删除
- 压缩 / 解压
- Hash
- 基础文本/图片预览

## 建议改动

- `web-ui/src/composables/useFileActions.ts`
- `web-ui/src/composables/useContextMenu.ts`
- `web-ui/src/components/actionbar/ActionBar.vue`
- `web-ui/src/components/files/ContextMenu.vue`
- `web-ui/src/components/dialogs/*.vue`
- `web-ui/src/components/preview/*.vue`
- `web-ui/src/stores/ui.ts`

## 关键要求

- 操作入口顺序、可用态和禁用态尽量保持现版一致。
- `ActionBar` 图标按钮要保留现有 tooltip 语义。
- 下载入口不能再出现重复按钮语义。
- 预览扩展名支持范围要与现版当前能力保持一致。
- 所有写操作完成后都要与当前目录刷新和任务反馈正确联动。

## 交付物

- 新前端下可用的主要文件操作入口与弹窗体系。
- 基础文件预览能力。

## 验收标准

- 用户可通过工具栏或右键菜单完成主要文件操作。
- 文本和图片预览可用。
- 选中态、禁用态、确认弹窗和刷新行为符合预期。

## 非目标

- 不在本任务中完成任务列表和事件同步的完整迁移。
