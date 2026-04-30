# Web UI 最优化 dist 构建脚本设计

## 设计边界

- Vite 的 `vite build` 默认执行生产构建，会启用生产模式优化、资源打包和代码压缩。
- 当前 `vite.config.ts` 已设置 `build.outDir = "../web/dist"` 与 `emptyOutDir = true`，构建时会清理并重新生成目标产物目录。
- 本次需求是新增 package script 选项，而不是重新设计构建配置。

## 方案

- 新增 `build:dist` 脚本：
  - 先执行 `npm run typecheck`，确保 TypeScript/Vue 类型检查通过。
  - 再执行 `vite build --mode production --emptyOutDir`，显式使用 production mode 并清理输出目录。
- 保留现有 `build` 脚本作为快速生产构建入口，避免影响已有调用方。
- 不使用 Terser 等额外压缩器，因为项目当前未依赖该工具；Vite 默认 esbuild 压缩已能生成优化生产产物。

## 验收标准

- `npm run build:dist` 可在 `web-ui` 目录执行。
- 脚本执行后应根据 Vite 配置刷新 `web/dist`。
- `package.json` 仍为有效 JSON，且现有脚本不被破坏。
