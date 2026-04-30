# Web UI 最优化 dist 构建脚本开发执行说明

## 开发任务

1. 修改 `web-ui/package.json`
   - 在 `scripts` 中新增 `build:dist`。
   - 脚本内容使用类型检查加生产构建的组合命令。
2. 验证脚本
   - 在 `web-ui` 目录运行 `npm run build:dist`。
   - 确认 Vite 成功输出生产产物。
3. 静态审查
   - 检查脚本名称是否清晰。
   - 检查命令是否复用现有工具链且不引入额外依赖。
   - 检查输出目录行为是否与 `vite.config.ts` 保持一致。

## 回归检查

- `npm run build` 原行为保持不变。
- `npm run typecheck` 可作为 `build:dist` 的前置质量门禁。
- `vite build --mode production --emptyOutDir` 与现有 Vite 配置兼容。
