# T52: Web Vue API、类型与运行时基础层

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run typecheck`
  - `npm run build`

## 目标

建立新前端的基础数据访问层，包括 HTTP 客户端、API 模块、类型定义和 WebSocket 客户端骨架，确保后续业务迁移可以基于统一运行时能力展开。

## 依赖

- `051-web_vue_workspace_and_toolchain.md`
- `012-web_frontend_stack_migration.md`

## 范围

- 建立统一 HTTP 请求封装
- 建立基础错误处理约定
- 建立前端侧 API 类型
- 按业务拆分 API 模块
- 建立 WebSocket 客户端骨架

## 建议改动

- `web-ui/src/api/http.ts`
- `web-ui/src/api/auth.ts`
- `web-ui/src/api/agents.ts`
- `web-ui/src/api/files.ts`
- `web-ui/src/api/tasks.ts`
- `web-ui/src/ws/client.ts`
- `web-ui/src/ws/events.ts`
- `web-ui/src/types/api.ts`
- `web-ui/src/types/domain.ts`

建议基础能力至少包含：

- `requestJson`
- `requestBlob`
- `requestRaw`
- 401 统一处理入口
- WebSocket 连接、关闭、重连和认证握手骨架

## 关键要求

- 默认复用现有 server API 与 `/api/ws/events` 协议，不主动改接口语义。
- 错误处理要能承载现有 `ApiError` 结构。
- 类型定义要覆盖登录、agent、文件列表、文件操作、任务列表、事件消息。
- 请求层与组件层必须解耦。

## 交付物

- 新前端可复用的 API 层与类型层。
- 可被后续 store 和组件直接使用的运行时基础设施。

## 验收标准

- 新前端中不再需要在组件里直接手写 `fetch`。
- HTTP 层可统一注入认证信息并处理常见错误。
- WebSocket 客户端至少具备可实例化的骨架和事件分发入口。

## 非目标

- 不在本任务中完成完整页面渲染。
- 不在本任务中完成所有任务事件联动。
