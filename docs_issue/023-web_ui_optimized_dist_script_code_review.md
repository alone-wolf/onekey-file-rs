# Web UI 最优化 dist 构建脚本 code review

## 基本信息

- 审查时间：2026-04-20 11:42 +0800
- 审查范围：`web-ui/package.json`、`docs_plan/046-web_ui_optimized_dist_script_plan.md`、`docs_design/047-web_ui_optimized_dist_script_design.md`、`docs_dev/108-web_ui_optimized_dist_script_task_pack.md`
- 审查方式：静态审查 + 构建入口验证

## 变更范围

- 在 `web-ui/package.json` 的 `scripts` 中新增 `build:dist`。
- 新脚本先执行 `npm run typecheck`，再执行 `vite build --mode production --emptyOutDir`。
- 保持现有 `dev`、`build`、`preview`、`typecheck`、`test` 脚本不变。

## 静态审查维度

- 功能正确性：`build:dist` 复用现有 Vite 配置，产物目录仍由 `vite.config.ts` 的 `build.outDir` 控制。
- 发布风险：显式指定 `--mode production` 与 `--emptyOutDir`，符合生成可发布优化产物的目标。
- 可维护性：脚本名称语义清晰，未覆盖既有 `build` 入口，降低对已有调用方的影响。
- 依赖风险：未新增依赖，避免引入额外包管理或锁文件变更。
- 文档一致性：plan/design/dev 文档均记录了范围、方案、验证步骤和回归检查项。

## 验证结果

- `cd web-ui && npm run build:dist`
  - 结果：通过
  - 类型检查：`vue-tsc --noEmit` 通过
  - 生产构建：Vite 成功输出到 `../web/dist`

## code review 结论

- 未发现本轮脚本与文档变更引入新的静态问题。
- 新增 `build:dist` 可作为显式生成最优化 `dist` 的脚本入口。
