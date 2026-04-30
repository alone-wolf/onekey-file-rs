# Web UI 最优化 dist 构建脚本计划

## 目标

- 在 `web-ui/package.json` 的 `scripts` 中增加一个显式选项，用于生成可发布的最优化 `dist` 产物。
- 保持现有 `build`、`dev`、`preview`、`typecheck`、`test` 语义不变。
- 新增脚本应复用 Vite 已配置的 `build.outDir`，确保产物仍输出到仓库既有的 Web 静态目录。

## 范围

- 仅修改 `web-ui/package.json` 的 `scripts`。
- 不调整 Vite 构建产物命名、资源拆分策略、输出目录和运行时逻辑。
- 不新增依赖，避免仅为脚本选项引入额外包管理变更。

## 实施顺序

1. 确认当前 `web-ui` 使用 Vite 生产构建，且 `vite.config.ts` 已配置 `outDir` 与清理策略。
2. 新增一个命名清晰的构建脚本，串联类型检查与生产模式构建。
3. 运行该脚本验证可生成优化后的 `dist` 产物。
4. 对脚本变更做静态 code-review，并将审查结论沉淀到 `docs_issue/`。
