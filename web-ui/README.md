# web-ui

`web-ui/` 是新的 Web 前端工程目录，承载后续基于 `Vue 3 + TypeScript + Vite` 的前端迁移工作。

当前阶段先提供：

- 独立的开发服务器入口
- 独立的构建产物入口
- 可扩展的 `src/` 分层目录结构

迁移期间旧版静态前端仍保留在 `web/static/` 作为功能与样式回归基线。

## 本地开发

安装依赖：

```bash
cd web-ui
npm install
```

启动开发服务器：

```bash
npm run dev
```

默认地址：

```text
http://127.0.0.1:5173/
```

`Vite` 会把 `/api`、`/ws`、`/healthz` 代理到本地 `server`。

## 构建与验证

生成给 Rust `server` 运行时静态托管使用的稳定产物：

```bash
npm run build
```

输出目录：

```text
web/dist/index.html
web/dist/app.js
web/dist/style.css
```

基础验证：

```bash
npm run typecheck
npm run test
npm run build
```

## 当前回归结论

已验证：

- 登录 / 登出与 JWT 恢复壳体
- agent 切换与目录浏览
- `agent + path` 导航历史、初始化恢复、`popstate`
- `PathBar` 展示态 / 编辑态
- 当前目录过滤与隐藏文件切换
- Action bar 基础文件操作入口
- 右键菜单
- 文本 / 图片预览
- 任务列表初始化与事件更新骨架

## 已知差异

- 当前文件操作弹窗仍使用浏览器原生 `prompt/confirm`，尚未迁移为自定义 Vue 对话框。
- 当前 action bar 仍以文本按钮为主，尚未完全对齐旧版图标化工具栏。
- 预览能力当前只覆盖文本和图片，与旧版当前范围一致，但更复杂预览仍未展开。
- 高一致性回归目前以结构、行为和关键链路为主，尚未做到逐像素视觉验收。
