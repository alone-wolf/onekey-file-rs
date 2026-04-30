# T65: 前端虚拟路径导航与 URL 迁移

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cd web-ui && npm run test`
  - `cd web-ui && npm run build`

## 目标

将页面主导航状态从 `agent + path` 迁移到 `virtual_path`，同时兼容现有 URL。

## 前置依赖

- `docs_dev/062-freeze_domain_and_virtual_path.md`
- `docs_dev/064-frontend_resource_store_and_unified_tree.md`

## 交付物

- `src/stores/virtual-navigation.ts`
- `?virtual_path=...` URL 支持
- `agent + path` 到 `virtual_path` 的兼容初始化逻辑
- PathBar 基于虚拟路径工作

## 建议改动文件

- 新增：`src/stores/virtual-navigation.ts`
- `src/stores/navigation.ts`
- `src/composables/useNavigation.ts`
- `src/components/pathbar/PathBar.vue`
- `src/components/pathbar/Breadcrumbs.vue`
- `src/components/pathbar/PathInput.vue`

## 实施步骤

1. 新增 `currentVirtualPath` 状态
2. 新增 URL 读写函数：
   - 读 `virtual_path`
   - 写 `virtual_path`
3. 初始化兼容逻辑：
   - 优先读 `virtual_path`
   - 否则读 `agent + path`
   - 再转换为 `virtual_path`
4. PathBar 面包屑切换为虚拟路径分段
5. PathInput 支持手动输入 `virtual_path`
6. 导航历史改成以 `virtual_path` 为主

## 兼容要求

- 旧链接在迁移期仍能打开
- 现有用户书签不立即失效

## 验收标准

- URL 可稳定表示当前虚拟路径
- TreeView 点击 root/目录可更新 `virtual_path`
- 刷新页面后能按 `virtual_path` 恢复位置
- 旧 `agent + path` 链接仍能通过兼容逻辑进入页面

## 风险提示

- 如果缓存 key、面包屑、历史状态不同步，会出现跳转错乱

## 建议 PR 范围

- 导航 store + URL 层 + PathBar
