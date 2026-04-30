# T59: Web Vue 构建接入、静态产物嵌入与运行切换

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm run build`
  - `cargo build --workspace`

## 目标

将新的 Vue 前端构建产物接入当前 Rust server，使其可以替代旧版静态页面，同时保留开发联调与迁移过渡所需的运行模式。

## 依赖

- `058-web_vue_tasks_events_and_session_resilience.md`
- `051-web_vue_workspace_and_toolchain.md`

## 范围

- 前端构建产物输出约定
- server 静态资源接入方式
- 开发模式与构建模式切换
- 本地运行配置更新
- README 运行方式更新

## 建议改动

- `web-ui/vite.config.ts`
- `crates/server/src/handlers.rs`
- `crates/server/src/app.rs`
- `onekey-tasks.yaml`
- `README.md`

可选接入方式：

- server 构建期嵌入 `web-ui` 产物
- 或将构建产物复制到 `web/dist` 后由 server 提供

## 关键要求

- 默认发布链路要支持新的前端产物。
- 迁移期间应保留旧版静态前端作为回退基线，直到新版本稳定。
- 本地开发应支持前端 dev server 代理到本地 server。
- 不应破坏当前单二进制分发体验。

## 交付物

- server 可提供新的 Vue 构建产物。
- 本地开发和构建发布两套链路说明。

## 验收标准

- 构建后访问 server 可打开新的前端页面。
- 本地开发模式可独立运行前端并联调 server。
- 一键运行配置和 README 已同步更新。

## 非目标

- 不在本任务中删除旧版 `web/static/`。
