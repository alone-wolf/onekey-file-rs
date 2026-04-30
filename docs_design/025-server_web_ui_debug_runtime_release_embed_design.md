# Server Web UI 调试态运行时静态托管、发布态静态嵌入设计

本文件基于 `docs_plan/024-server_web_ui_debug_runtime_release_embed_plan.md`，用于定义 `server` 在 `debug` 与 `release` 两种构建形态下的 Web UI 静态资源提供方案。

本设计要解决的问题非常聚焦：

- 本地联调希望继续保留“运行时直接读取 `web/dist/`”的高效率体验
- 发布分发希望恢复“单二进制即可运行”的交付形态
- 同时不改变当前 `web-ui -> web/dist -> server` 的构建边界

## 1. 设计目标

### 1.1 调试态目标

- `debug` 构建下，`server` 继续直接从 `web/dist/` 读取静态资源
- 保持 `cd web-ui && npm run build` 后即可联调的现有使用方式
- 避免每次本地改前端都重新嵌入静态资源并重编 Rust 二进制

### 1.2 发布态目标

- `release` 构建下，`server` 把 `web/dist/` 产物嵌入二进制
- 发布运行时不再依赖额外携带 `web/dist/`
- 缺少前端构建产物时尽早在构建阶段失败，而不是运行时才暴露

### 1.3 兼容性目标

- 保持当前 Web 入口和资源路径不变：
  - `/`
  - `/app.js`
  - `/style.css`
  - `/assets/*`
  - `/chunks/*`
- 保持当前 API、WebSocket、鉴权、中间件和业务 handler 不变
- 保持 `web-ui/vite.config.ts` 当前输出约定不变

## 2. 设计边界

### 2.1 本轮保持不变

- `web-ui` 仍使用 `Vite build` 输出到 `web/dist/`
- `web-ui` 业务代码与接口调用方式不变
- `server` 的 API 路由和事件通道路由不变
- `onekey-tasks.yaml` 中 debug 联调的基本链路不变

### 2.2 本轮需要改变

- `server` 内部的 Web UI 静态资源提供实现
- `server` 构建期对 `web/dist/` 的校验方式
- `README.md` 中关于 debug / release 两套构建方式的说明
- server 侧与静态资源模式相关的验证策略

## 3. 核心设计结论

### 3.1 新增独立 `web_ui` 模块，统一承接静态资源逻辑

当前 `crates/server/src/app.rs` 中直接手写：

- `ServeFile(index.html)`
- `ServeFile(app.js)`
- `ServeFile(style.css)`
- `ServeDir(assets/)`
- `ServeDir(chunks/)`

这会把“路由定义”和“资源来源”耦合在一起，不利于 debug / release 两种资源来源共享一套行为。

本轮设计建议新增独立模块，例如：

- `crates/server/src/web_ui.rs`

职责收敛为：

- 统一暴露 `web_ui_router()`
- 统一实现静态资源读取
- 统一生成 `Response`
- 统一处理 MIME、缺失资源和日志

`app.rs` 只负责：

- 合并 API 路由
- 合并 `web_ui::router()`

不再直接关心静态资源具体来自磁盘还是来自嵌入产物。

### 3.2 采用 `rust-embed` 作为静态资源承载方案

本轮主方案建议使用 `rust-embed`。

原因：

- 它天然适配“debug 读磁盘、release 用嵌入资源”的双态需求
- 不需要为 debug / release 分别维护两套完全不同的读取逻辑
- 能直接以 `web/dist/` 为资源根目录，保持当前构建边界不变
- 对 `assets/`、`chunks/` 这类子目录支持自然

设计约束如下：

- `RustEmbed` 的 `folder` 指向 `../../web/dist`
- 不开启 `debug-embed`
- 保持默认行为：
  - `debug`
    - 从文件系统读取
  - `release`
    - 从编译期嵌入资源读取

一句话概括：

> 使用同一套资源访问 API，在调试态落到磁盘读取，在发布态落到嵌入字节。

### 3.3 用 `build.rs` 明确承接发布态 fail-fast 校验

仅依赖运行时读取行为还不够，因为用户要求发布态切换为嵌入，而不是“有则嵌入、无则凑合运行”。

因此本轮设计要求在 `crates/server/` 增加 `build.rs`，承担两类职责：

1. 告诉 Cargo 何时需要重新构建
   - `cargo:rerun-if-changed=../../web/dist`
2. 在 `release` 构建时校验关键前端产物是否存在
   - `web/dist/index.html`
   - `web/dist/app.js`
   - `web/dist/style.css`

这里刻意只把以下文件视为“强必需”：

- `index.html`
- `app.js`
- `style.css`

而不把以下目录作为必需：

- `assets/`
- `chunks/`

原因是：

- 某些前端构建结果未必会产出这些目录
- 目录是否存在取决于当前打包结果，而不是静态托管模式本身

如果 `release` 构建缺失关键文件，应直接让构建失败，并给出明确提示，例如：

- 请先执行 `cd web-ui && npm run build`

### 3.4 路由保持显式，不引入全局 catch-all SPA 路由

本轮不建议把当前静态资源入口改成泛化的：

- `/{*path}`

原因有三点：

1. 当前项目不是多页面路由型 SPA
   - 现有核心状态仍然主要依赖 query / 内存状态 / API
2. 过宽的 catch-all 更容易与未来 API 路径、错误语义和 404 处理发生耦合
3. 当前 Vite 产物入口结构固定，继续显式列举路径更稳定

因此设计上保持以下静态路由形态：

- `/` -> `index.html`
- `/app.js` -> `app.js`
- `/style.css` -> `style.css`
- `/assets/{*path}` -> `assets/...`
- `/chunks/{*path}` -> `chunks/...`

也就是说：

- 统一的是“资源提供实现”
- 不是“改造成新的路由模型”

### 3.5 不把 `npm run build` 自动塞进 Cargo 构建流程

本轮不建议在 `build.rs` 中主动调用 Node / npm，也不建议在 `cargo build --release` 时隐式拉起前端构建。

原因：

- 引入外部命令依赖后，Cargo 构建错误会变得更混杂
- 开发机和 CI 的 Node 环境准备状态未必一致
- 当前仓库已经通过 `README.md` 与 `onekey-tasks.yaml` 约定了显式前端构建步骤

因此本轮边界是：

- `build.rs` 负责“检查是否已构建”
- 不负责“替你执行构建”

## 4. 模块设计

## 4.1 模块边界

建议新增：

- `crates/server/src/web_ui.rs`

建议对外暴露：

- `pub fn router() -> Router<AppState>`

内部职责：

- 维护静态资源路径到资源文件名的映射
- 从统一资源源读取字节
- 推断 `Content-Type`
- 构造 `Response`
- 对缺失资源返回 `404`
- 对异常场景输出明确日志

`crates/server/src/app.rs` 中的改动控制在最小范围：

- 删除现有 `ServeFile` / `ServeDir` 组装逻辑
- 改为 `.merge(web_ui::router())`

## 4.2 资源读取接口

建议在 `web_ui.rs` 内部统一封装一个资源读取 helper，例如：

- `load_web_asset(path: &str) -> Option<WebAsset>`

其中 `WebAsset` 至少包含：

- `bytes`
- `content_type`

读取流程统一如下：

1. 路由将 URL 映射到产物相对路径
2. 调用嵌入资源访问接口读取内容
3. 若存在：
   - 生成带正确 `Content-Type` 的 `200 OK`
4. 若不存在：
   - 返回 `404 Not Found`
   - 打印带路径信息的调试日志

这里不再区分：

- “这是磁盘文件”
- “这是嵌入文件”

上层只关心：

- 能否取到资源
- 该返回什么响应头

## 4.3 资源路径映射

建议维持如下显式映射：

| URL | 资源路径 |
|---|---|
| `/` | `index.html` |
| `/app.js` | `app.js` |
| `/style.css` | `style.css` |
| `/assets/{*path}` | `assets/{path}` |
| `/chunks/{*path}` | `chunks/{path}` |

这样做的好处是：

- 与当前 `vite.config.ts` 完全一致
- 与现有 `e2e` 测试一致
- 不需要引入额外路径重写或 SPA fallback 语义

## 4.4 MIME 与响应头策略

建议在 `server` 侧统一推断并返回 `Content-Type`。

推荐使用：

- `mime_guess`

并保留少量明确覆盖：

- `index.html` -> `text/html; charset=utf-8`
- `app.js` -> `text/javascript; charset=utf-8`
- `style.css` -> `text/css; charset=utf-8`

其余文件：

- 按扩展名推断
- 推断失败时回退到 `application/octet-stream`

本轮不建议新增激进缓存头，例如：

- `Cache-Control: public, max-age=31536000, immutable`

原因是当前 `vite.config.ts` 输出文件名并未全面采用内容哈希：

- `app.js`
- `style.css`
- `chunks/[name].js`
- `assets/[name][extname]`

在文件名稳定的前提下，激进缓存更容易导致发布后用户拿到旧资源。

因此本轮保持：

- 不额外强化缓存策略
- 先保证正确性与调试一致性

## 4.5 缺失资源时的行为

### debug

当开发者忘记先构建 `web-ui` 时，`debug` 模式下请求静态资源可能失败。

本轮设计建议：

- HTTP 语义保持标准：
  - 缺资源返回 `404`
- server 日志提供明确提示：
  - 指出缺少哪个文件
  - 提示先执行 `cd web-ui && npm run build`

这样既不引入特殊状态码分支，也能让本地问题更易定位。

### release

`release` 缺失资源不应等到运行时才暴露。

本轮设计要求：

- 构建阶段直接失败
- 运行阶段默认可认为关键嵌入资源一定存在

## 5. 构建设计

## 5.1 `Cargo.toml`

建议在 `crates/server/Cargo.toml` 新增依赖：

- `rust-embed`
- `mime_guess`

如实现中需要更精细的 header 处理，可继续复用当前 `axum` / `http` 相关类型，不新增额外 Web 框架依赖。

## 5.2 `build.rs`

建议新增：

- `crates/server/build.rs`

职责：

- 声明 `web/dist` 变更会触发重新构建
- 在 `PROFILE=release` 时校验关键文件存在

建议校验逻辑：

1. 解析 `../../web/dist`
2. 检查：
   - `index.html`
   - `app.js`
   - `style.css`
3. 任一缺失则：
   - `panic!`
   - 输出明确提示，要求先构建前端

## 5.3 构建路径约束

本轮默认以下链路成立：

1. `cd web-ui && npm run build`
2. `cargo build --release -p onekey-files-server`

仍然以：

- `web-ui/`
  - 负责前端构建
- `web/dist/`
  - 负责前端产物落地
- `crates/server`
  - 负责消费产物并提供页面

这三者为清晰边界，不相互越权。

## 6. 测试与验证设计

## 6.1 保留现有静态资源 smoke 测试

当前 `crates/server/tests/e2e.rs` 已经覆盖：

- `GET /`
- `GET /app.js`

本轮实现后，这些断言应继续成立。

这意味着：

- 不论底层来自磁盘还是嵌入
- 外层 HTTP 行为都不应回退

## 6.2 增加更聚焦的静态资源测试

建议在 `server` 侧补充更聚焦的测试，验证：

- `/style.css` 可返回成功
- 缺失资产路径返回 `404`
- `Content-Type` 与资源类型匹配

这类测试可以更小粒度地验证静态资源模块，而不必依赖完整远端文件流闭环。

## 6.3 debug / release 双构建验证

由于 debug 与 release 走的是两种不同资源来源，本轮验证不能只停留在：

- `cargo test`

还需要至少覆盖：

- `cargo build -p onekey-files-server`
- `cargo build --release -p onekey-files-server`

重点在于：

- debug 分支能编过
- release 嵌入分支能编过
- `build.rs` 的校验逻辑按预期生效

## 6.4 人工回归建议

建议开发阶段进行两类人工验证：

### 调试态回归

1. 执行 `cd web-ui && npm run build`
2. 执行 `cargo run -p onekey-files-server`
3. 打开首页，确认页面正常
4. 修改前端后再次构建到 `web/dist/`
5. 重启 server，确认读取的是最新产物

### 发布态回归

1. 执行 `cd web-ui && npm run build`
2. 执行 `cargo build --release -p onekey-files-server`
3. 启动 `target/release/onekey-files-server`
4. 临时移走运行目录附近的 `web/dist/`
5. 再次访问首页，确认页面仍可打开

## 7. 方案取舍

### 7.1 为什么选 `rust-embed`，不直接手写 `include_bytes!`

`include_bytes!` 更适合少量固定文件。

而当前 Web 资源还包含：

- `assets/`
- `chunks/`

如果继续扩展，目录树会逐步增长。

因此相比手写多个：

- `include_bytes!(...)`

使用目录级嵌入方案更稳定，也更少样板代码。

### 7.2 为什么不选“debug / release 两套完全独立实现”

如果 debug 继续 `ServeFile/ServeDir`，release 改成另一套内存 handler，问题在于：

- 两套路径映射容易漂移
- MIME 和错误语义容易不一致
- 测试和维护成本会上升

因此本轮更推荐：

- 统一路由
- 统一响应生成
- 只切换资源来源

### 7.3 为什么不顺手做 SPA fallback

本轮目标只是切换静态资源来源，不是重新定义页面路由。

如果顺手做：

- 所有未知路径回 `index.html`

会引入新的语义变化：

- 真正不存在的静态资源不再返回 `404`
- 后续 API 路径冲突的判断会更复杂

因此本轮明确不做。

## 8. 实施顺序建议

按仓库流程，后续 `docs_dev/` 建议拆成以下执行顺序：

1. 新建 `web_ui` 模块，收敛静态资源响应逻辑
2. 接入 `rust-embed`，替换 `app.rs` 中直连 `ServeFile` / `ServeDir` 的方式
3. 新增 `build.rs`，实现 release 产物校验
4. 补充测试与 README
5. 运行 debug / release 双模式验证

## 9. 验收标准

- `cargo build -p onekey-files-server` 下，`server` 继续以运行时方式提供 `web/dist/`
- `cargo build --release -p onekey-files-server` 下，`server` 以前端嵌入方式提供同一批资源
- `release` 构建时若缺少 `web/dist/index.html`、`app.js`、`style.css`，构建直接失败
- `/`、`/app.js`、`/style.css`、`/assets/*`、`/chunks/*` 的外部访问路径保持不变
- 现有 API / WebSocket 路由行为不受影响
- 文档明确说明两种模式的使用方式和前端构建前置条件
