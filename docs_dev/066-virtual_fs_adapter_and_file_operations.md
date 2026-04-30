# T66: Virtual FS Adapter 与文件操作模型切换

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cd web-ui && npm run test`
  - `cd web-ui && npm run build`
  - `cargo test --workspace`

## 目标

把前端文件操作从 `agentId + path` 模型切换到 `virtual_path` 模型，同时尽量复用现有后端接口。

## 前置依赖

- `docs_dev/062-freeze_domain_and_virtual_path.md`
- `docs_dev/065-frontend_virtual_navigation_and_url_migration.md`

## 交付物

- `src/api/virtual-fs.ts`
- `virtual_path` 主模型的文件操作函数
- 文件选中态与目录缓存逐步切换到 `virtual_path`

## 建议改动文件

- 新增：`src/api/virtual-fs.ts`
- `src/api/files.ts`
- `src/stores/files.ts`
- `src/composables/useFileActions.ts`
- `src/components/files/*`
- `src/components/actionbar/*`

## 实施步骤

1. 新增 `virtual-fs` adapter，先提供：
   - `listVirtualFiles`
   - `statVirtualPath`
   - `readVirtualText`
   - `mkdirVirtualPath`
   - `renameVirtualPath`
   - `deleteVirtualPath`
2. 第一阶段在 adapter 内部继续走旧 API
3. 在 `files store` 中新增/切换：
   - `currentVirtualPath`
   - `selectedVirtualPaths`
4. 目录缓存 key 改为 `virtual_path`
5. FilesPanel 与 ContextMenu 操作改为基于 `virtual_path`
6. ActionBar 写操作改为通过新 adapter 发起

## 关键要求

- 尽量不同时重写 UI 样式和交互，先完成主模型切换
- 旧 API 只作为实现细节，页面不再直接依赖它

## 验收标准

- 打开目录、重命名、创建目录、删除等基础操作都可通过 `virtual_path` 正常工作
- 目录缓存不再仅依赖 `agent + path`
- 页面主操作层不直接调用旧 `listFiles(agentId, path)` 风格函数

## 风险提示

- 这里是迁移拐点，容易出现状态重复和缓存错位，需要控制 PR 范围

## 建议 PR 范围

- adapter + files store + 基础文件操作链路
