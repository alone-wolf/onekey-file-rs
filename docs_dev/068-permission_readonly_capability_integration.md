# T68: 权限、只读与 Capability 治理接入

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cd web-ui && npm run typecheck`
  - `cargo test --workspace`

## 目标

把设计文档里的 `readonly`、capability、权限校验真正接入 UI 和接口链路，防止统一树上线后出现“能点但不能用”或越权问题。

## 前置依赖

- `docs_dev/063-server_managed_roots_and_agents_api.md`
- `docs_dev/066-virtual_fs_adapter_and_file_operations.md`
- `docs_dev/067-cross_agent_task_and_transfer_mvp.md`

## 交付物

- root 只读治理
- capability 驱动的按钮启用/禁用
- 服务端写操作权限校验
- 错误码与前端提示接入

## 建议改动文件

- server 写操作入口
- `src/stores/resources.ts`
- `src/composables/useFileActions.ts`
- `src/components/actionbar/*`
- `src/components/files/ContextMenu.vue`
- `src/components/files/FilesPanel.vue`

## 实施步骤

1. 服务端为写操作统一接入 root/path 权限检查
2. root 输出中补齐：
   - `readonly`
   - `capabilities`
3. 前端新增 capability 判断函数
4. ActionBar 和右键菜单按 capability 动态禁用
5. 只读 root 下禁用：
   - 上传
   - 创建目录
   - 删除
   - 重命名
   - move/copy into target
6. 错误码统一映射到 toast/错误提示

## 验收标准

- 只读 root 下不会误触发写操作
- 没有能力的节点不会展示错误的操作入口
- 服务端越权请求会被正确拒绝
- 前端能给出可理解的错误提示

## 风险提示

- 如果只做前端禁用而不做服务端校验，会留下越权风险

## 建议 PR 范围

- 服务端权限校验 + 前端能力门控
