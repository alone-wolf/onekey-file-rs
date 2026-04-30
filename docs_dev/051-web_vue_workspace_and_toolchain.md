# T51: Web Vue 工程骨架与工具链初始化

## 状态

- [x] 已完成
- 完成时间: 2026-04-01
- 验证方式:
  - `npm install`
  - `npm run build`
  - `npm run typecheck`

## 目标

为新的 `Node.js + TypeScript + Vue 3` 前端建立独立工程骨架，跑通最小开发与构建链路，为后续逐步迁移现有 Web 功能提供承载基础。

## 依赖

- `012-web_frontend_stack_migration.md`

## 范围

- 新建独立前端工程目录，例如 `web-ui/`
- 初始化 `Vite + Vue 3 + TypeScript`
- 建立基础目录结构
- 配置基础脚本
- 保留旧版 `web/static/` 作为迁移期间基线

## 建议改动

- `web-ui/package.json`
- `web-ui/tsconfig.json`
- `web-ui/vite.config.ts`
- `web-ui/index.html`
- `web-ui/src/main.ts`
- `web-ui/src/App.vue`
- `web-ui/src/styles/`

建议目录至少包含：

- `src/api/`
- `src/ws/`
- `src/stores/`
- `src/types/`
- `src/components/`
- `src/composables/`
- `src/styles/`

## 关键要求

- 不覆盖或删除现有 `web/static/`。
- 工程目录结构要直接服务于后续迁移，不要只停留在默认模板状态。
- 需要能区分“开发模式”和“构建模式”。
- 必须使用 TypeScript，不允许继续以纯 JS 为主。

## 交付物

- 一个可安装依赖、可本地启动、可构建的 Vue 前端工程骨架。
- 基础目录结构和脚本约定。

## 验收标准

- `web-ui` 可完成依赖安装。
- `npm run dev` 或等价命令可启动开发服务器。
- `npm run build` 或等价命令可生成构建产物。
- 旧版静态前端仍然保留。

## 非目标

- 不在本任务中迁移具体业务页面和交互。
- 不在本任务中接入 server 构建嵌入。
