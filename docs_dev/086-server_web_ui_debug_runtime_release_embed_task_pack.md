# T90-T94: Server Web UI 调试态运行时静态托管、发布态静态嵌入任务包

## 状态

- [x] 已编写（2026-04-10）
- [x] 已完成（2026-04-10）
- 对应规划: `docs_plan/024-server_web_ui_debug_runtime_release_embed_plan.md`
- 对应设计: `docs_design/025-server_web_ui_debug_runtime_release_embed_design.md`
- 执行方式: 本文件包含一组顺序执行的子任务，默认按 `T90 -> T94` 推进

## 目标

基于 `docs_design/025-server_web_ui_debug_runtime_release_embed_design.md`，将 `server` 当前“仅运行时读取 `web/dist/`”的静态资源模式，改造成：

- `debug`
  - 继续运行时静态托管
- `release`
  - 静态资源嵌入二进制

并在不改变现有 Web 入口路径的前提下，补齐构建校验、测试回归与说明文档。

## 依赖

- `docs_design/025-server_web_ui_debug_runtime_release_embed_design.md`
- `docs_dev/059-web_vue_build_embed_and_runtime_switch.md`
- 如需参考现有 server 路由结构，可查看 `crates/server/src/app.rs`
- 如需参考现有 server e2e 风格，可查看 `crates/server/tests/e2e.rs`

## 范围

- `server` 静态资源模块抽取
- `debug/release` 双态资源来源切换
- `release` 构建前置校验
- 静态资源最小测试与回归验证
- `README.md` 使用说明同步

## 非范围

- 不修改 `web-ui/src/` 业务代码
- 不改造 `web-ui/vite.config.ts` 当前产物命名约定
- 不把 `npm run build` 自动塞进 Cargo 构建流程
- 不引入 catch-all SPA fallback 路由
- 不调整现有 API、WebSocket、鉴权和业务 handler 语义

## 统一约束

- 前端产物来源必须继续固定为 `web/dist/`，不得改成直接读取 `web-ui/src/`。
- 静态入口路径必须保持不变：
  - `/`
  - `/app.js`
  - `/style.css`
  - `/assets/*`
  - `/chunks/*`
- `debug` 下优先保证本地联调效率，不得退化为“每次都要嵌入后再调试”。
- `release` 下缺失关键前端产物必须构建失败，不能把问题推迟到运行时。
- 如果实现过程中发现路径模型、资源来源或构建策略需要改变，必须先同步 `docs_design/025-server_web_ui_debug_runtime_release_embed_design.md`，再继续编码。

## 建议改动范围

- `crates/server/src/app.rs`
- `crates/server/src/lib.rs`
- 新增 `crates/server/src/web_ui.rs`
- 新增 `crates/server/build.rs`
- `crates/server/Cargo.toml`
- `crates/server/tests/e2e.rs`
- 如有必要补充：
  - `crates/server/src/**/*.rs`
  - `crates/server/tests/*.rs`
- `README.md`

---

## T90: 抽离 `server` Web UI 静态资源模块骨架

### 状态

- [x] 已完成（2026-04-10）

### 目标

先把当前散落在 `app.rs` 中的静态资源路由和响应逻辑收敛到独立模块，为后续 `debug/release` 双态资源来源切换提供稳定落点。

### 范围

- 新增 `crates/server/src/web_ui.rs`
- `crates/server/src/lib.rs`
- `crates/server/src/app.rs`

### 实施步骤

1. 新建 `crates/server/src/web_ui.rs`，作为 Web UI 静态资源的唯一入口模块。
2. 在模块中显式定义 URL 到资源路径的映射：
   - `/` -> `index.html`
   - `/app.js` -> `app.js`
   - `/style.css` -> `style.css`
   - `/assets/{*path}` -> `assets/{path}`
   - `/chunks/{*path}` -> `chunks/{path}`
3. 在模块中提供统一的响应构造 helper，集中处理：
   - 成功响应
   - `404 Not Found`
   - `Content-Type`
4. 在 `lib.rs` 中导出 `web_ui` 模块。
5. 在 `app.rs` 中移除直接的 `ServeFile` / `ServeDir` 组装，改为 `.merge(web_ui::router())`。

### 验收标准

- `app.rs` 中不再直接拼接 Web UI 静态文件路由。
- 静态资源路径映射只在 `web_ui.rs` 中维护一份。
- API / WebSocket 路由位置和行为不发生变化。

### 关键注意

- 这一任务先完成模块收敛，不在此阶段引入复杂的构建期校验逻辑。
- 显式路径映射必须保留，不要顺手改成泛化 catch-all。

### 完成说明

- 已新增 `crates/server/src/web_ui.rs` 作为静态资源唯一入口模块。
- 已在 `crates/server/src/lib.rs` 中导出 `web_ui` 模块。
- `crates/server/src/app.rs` 已移除直接的 `ServeFile` / `ServeDir` 托管逻辑，改为统一 `.merge(web_ui::router())`。

---

## T91: 接入 `rust-embed` 双态资源来源

### 状态

- [x] 已完成（2026-04-10）

### 目标

在统一静态资源模块之上接入 `rust-embed`，实现同一套读取 API 在 `debug` 走磁盘、在 `release` 走嵌入资源。

### 范围

- `crates/server/Cargo.toml`
- `crates/server/src/web_ui.rs`
- 如有必要：`crates/server/src/app.rs`

### 实施步骤

1. 在 `crates/server/Cargo.toml` 中新增：
   - `rust-embed`
   - `mime_guess`
2. 在 `web_ui.rs` 中定义面向 `../../web/dist` 的嵌入资源类型。
3. 保持默认 `rust-embed` 行为：
   - `debug` 读取文件系统
   - `release` 使用编译期嵌入资源
4. 让静态资源响应统一通过嵌入资源访问接口取字节，而不是继续依赖 `ServeFile` / `ServeDir`。
5. 统一处理基础 MIME：
   - `index.html`
   - `app.js`
   - `style.css`
   - 其余按扩展名推断
6. 清理旧的 `ServeFile` / `ServeDir` 相关导入和实现残留。

### 验收标准

- `debug` 构建下仍可直接读取 `web/dist/` 的最新文件。
- `release` 构建下静态资源来源已切换为二进制嵌入。
- 静态资源 URL 不发生任何变化。
- 不引入新的 catch-all 或 fallback 路由语义。

### 关键注意

- 不要启用 `debug-embed` 一类会改变调试态行为的配置。
- 不要在这一任务中顺手改动 `web-ui` 产物命名规则。

### 完成说明

- 已在 `crates/server/Cargo.toml` 中新增 `rust-embed` 与 `mime_guess`。
- `web_ui.rs` 已基于 `rust-embed` 从 `../../web/dist` 统一读取资源。
- 已统一 `index.html`、`app.js`、`style.css` 的 `Content-Type`，其余资源走扩展名推断。

---

## T92: 增加 `release` 构建前置校验

### 状态

- [x] 已完成（2026-04-10）

### 目标

通过 `build.rs` 把发布态的关键前端产物缺失问题前移到构建阶段，确保 `release` 构建产物具备可运行的 Web UI。

### 范围

- 新增 `crates/server/build.rs`
- 如有必要：`crates/server/Cargo.toml`

### 实施步骤

1. 新增 `crates/server/build.rs`。
2. 增加：
   - `cargo:rerun-if-changed=../../web/dist`
3. 在 `build.rs` 中识别当前构建 profile。
4. 当 `PROFILE=release` 时，校验以下文件存在：
   - `../../web/dist/index.html`
   - `../../web/dist/app.js`
   - `../../web/dist/style.css`
5. 若任一关键文件缺失，直接构建失败，并给出明确提示：
   - 先执行 `cd web-ui && npm run build`
6. 保持 `debug` 构建不强制拦截，以免影响本地快速调试。

### 验收标准

- `release` 构建在缺少关键前端产物时会立即失败。
- 失败信息足够明确，能指导开发者补齐前端构建步骤。
- `build.rs` 不会主动调用 `npm`、`node` 或其他外部命令。

### 关键注意

- `assets/`、`chunks/` 不应被当作强必需目录校验。
- 本任务只做“是否已构建”的校验，不做“自动帮你构建”。

### 完成说明

- 已新增 `crates/server/build.rs`。
- 已接入 `cargo:rerun-if-changed` 监听 `web/dist`。
- 已在 `release` 构建时校验 `index.html`、`app.js`、`style.css` 是否存在，并给出明确失败提示。

---

## T93: 补静态资源测试与双模式回归

### 状态

- [x] 已完成（2026-04-10）

### 目标

补齐针对静态资源模块的最小测试与构建回归，确保迁移后外部 HTTP 语义保持稳定，且 `debug/release` 两种构建形态都可通过。

### 范围

- `crates/server/tests/e2e.rs`
- 如有必要新增 `crates/server/tests/*`

### 实施步骤

1. 保留并继续通过现有：
   - `GET /`
   - `GET /app.js`
   的断言。
2. 补充静态资源测试覆盖：
   - `GET /style.css`
   - 一个不存在的 `/assets/...` 或 `/chunks/...` 路径返回 `404`
   - 关键资源 `Content-Type` 基本正确
3. 如需要，增加小粒度 helper 测试，验证：
   - 路径映射
   - MIME 推断
4. 执行针对性验证：
   - `cargo test -p onekey-files-server`
   - `cargo build -p onekey-files-server`
   - `cargo build --release -p onekey-files-server`

### 验收标准

- 迁移后首页和主脚本请求仍可通过。
- 样式资源与缺失资源路径的 HTTP 语义稳定。
- `debug` 和 `release` 两种构建形态都能通过构建验证。

### 回归检查

- 静态资源模块不应影响现有业务 API e2e。
- `release` 构建校验失败时，应能明确定位是前端产物缺失，而不是其他 server 编译错误。

### 完成说明

- 已在 `crates/server/tests/e2e.rs` 中补充 `/style.css`、缺失资产 `404` 和关键资源 `Content-Type` 断言。
- 已在 `crates/server/src/web_ui.rs` 中补充最小 MIME helper 单元测试。
- 已执行：
  - `cargo test -p onekey-files-server`
  - `cargo build -p onekey-files-server`
  - `cargo build --release -p onekey-files-server`

---

## T94: 同步 README 与联调/发布说明

### 状态

- [x] 已完成（2026-04-10）

### 目标

把本轮运行模式切换同步到根文档中，明确开发者如何在 `debug` 和 `release` 下使用新的静态资源提供策略。

### 范围

- `README.md`

### 实施步骤

1. 更新当前 README 中关于 server 托管前端的说明：
   - 从“默认运行时静态托管”
   - 调整为“debug 运行时托管，release 嵌入”
2. 明确 debug 联调链路：
   - `cd web-ui && npm run build`
   - `cargo run -p onekey-files-server`
3. 明确 release 构建链路：
   - `cd web-ui && npm run build`
   - `cargo build --release -p onekey-files-server`
4. 明确说明：
   - release 运行时不再依赖外部 `web/dist/`
   - 但 release 构建前仍需要先准备 `web/dist/`
5. 如文档中仍有“server 当前默认以运行时静态托管方式提供 `web/dist/`”等旧表述，需统一改写。

### 验收标准

- README 已明确区分 debug 与 release 的静态资源模式。
- 本地联调步骤与发布构建步骤都能从文档中直接找到。
- 文档表述与实际构建行为一致，不再保留过期描述。

### 建议人工验证

1. 先按 README 执行 debug 方式，确认页面可打开。
2. 再按 README 执行 release 方式，确认页面可打开。
3. 启动 release 二进制后，临时移走运行目录下的 `web/dist/`，确认首页仍可访问。

### 完成说明

- 已同步 `README.md` 中关于静态资源模式的描述。
- 已明确区分 debug 联调与 release 构建两条使用链路。
- 已移除“server 当前默认仅运行时读取 `web/dist/`”的过期表述。

## 最终验证

- [x] `cargo fmt --all`
- [x] `cargo test -p onekey-files-server`
- [x] `cargo build -p onekey-files-server`
- [x] `cargo build --release -p onekey-files-server`
