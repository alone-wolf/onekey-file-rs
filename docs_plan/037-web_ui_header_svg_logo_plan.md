# Web UI 左上角 SVG Logo 规划

## 1. 背景

当前 `web-ui` 的头部左上角仅有 `Onekey Files` 文本，品牌识别度较弱。用户希望增加一个可直接展示在左上角的 SVG logo，用于强化产品形象并提升界面完成度。

## 2. 目标

- 为 `onekey-files` 产出一个独立 SVG logo；
- 将 logo 接入 `web-ui` 左上角头部品牌区域；
- 保持现有头部布局和会话操作区稳定；
- 让 logo 在小尺寸下仍具备可辨识度。

## 3. 范围

### 3.1 本次纳入

- 记录本次用户需求到 `docs_issue/`；
- 设计并新增 `web-ui` 可直接引用的 SVG 资源；
- 调整 `AppShell` 左上角品牌区域结构与样式；
- 补充本次 `plan / design / dev / issue` 文档；
- 执行前端类型检查与构建验证；
- 完成默认一次静态审查并记录结论。

### 3.2 本次不纳入

- 不改动登录页和加载页的品牌展示样式；
- 不新增深色主题专用 logo 变体；
- 不调整浏览器 favicon、PWA 图标或应用启动图；
- 不改动头部右侧的会话、任务和设置交互。

## 4. 实施顺序

1. 先记录用户本次 logo 需求到 `docs_issue/`；
2. 在 `docs_design/` 明确 logo 视觉语义、配色与挂载方式；
3. 在 `docs_dev/` 固化具体改动文件、实施步骤与验证口径；
4. 新增 SVG 资源并接入 `AppShell`；
5. 调整头部品牌样式，确保与现有布局兼容；
6. 执行 `cd web-ui && npm run typecheck && npm run build`；
7. 完成静态审查并将结果写入 `docs_issue/`。

## 5. 依赖关系

- 依赖 `web-ui/src/components/shell/AppShell.vue` 作为左上角品牌入口；
- 依赖 `web-ui/src/styles/components.css` 中 `shell-header` 与 `shell-header-leading` 的现有头部布局；
- 依赖 Vite 对静态 SVG 资源的现有打包能力，无需新增构建链配置。

## 6. 验收口径

- `AppShell` 左上角出现新的 SVG logo 与文字品牌组合；
- logo 在头部中垂直居中，且不会压缩右侧会话区域；
- logo 在小尺寸下仍能表达“钥匙 + 文件”的核心语义；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
