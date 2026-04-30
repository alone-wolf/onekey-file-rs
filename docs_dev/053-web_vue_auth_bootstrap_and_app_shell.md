# T53: Web Vue 登录引导、鉴权启动与应用壳体

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run typecheck`
  - `npm run build`

## 目标

迁移 Web 的登录、JWT 持有、启动恢复和主应用壳体，确保新前端在认证闭环上与现版保持一致，并具备进入主文件管理页面的能力。

## 依赖

- `052-web_vue_api_types_and_runtime_foundation.md`
- `039-web_login_jwt_storage_and_request_injection.md`
- `040-web_events_auth_and_session_recovery.md`

## 范围

- 登录页
- JWT 存储与恢复
- `/api/auth/me` 启动校验
- 登出行为
- 应用根组件与主壳体切换

## 建议改动

- `web-ui/src/App.vue`
- `web-ui/src/views/LoginView.vue`
- `web-ui/src/views/FileManagerView.vue`
- `web-ui/src/stores/auth.ts`
- `web-ui/src/composables/useAuth.ts`

建议状态至少包含：

- `token`
- `currentUser`
- `isAuthenticated`
- `authChecked`
- `loginPending`
- `authError`

## 关键要求

- `Basic Auth` 只用于登录接口。
- JWT 保存策略要与现版一致，优先保持 `sessionStorage` 语义。
- `server` 返回 401 时要能清理本地登录态并回到登录界面。
- 若启用了 `ONEKEY_WEB_AUTH_OFF`，前端应能兼容跳过登录流程。

## 交付物

- 新版登录页。
- JWT 生命周期管理。
- 登录后进入主应用壳体的闭环。

## 验收标准

- 未登录时显示登录页。
- 登录成功后进入主壳体。
- 刷新页面后可基于本地 JWT 做恢复校验。
- 登出或 JWT 失效后可正确回到登录页。

## 非目标

- 不在本任务中迁移完整文件管理页面内容。
