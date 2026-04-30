# Server Web UI 调试态运行时静态托管、发布态静态嵌入规划

## 状态

- [x] 已规划（2026-04-10）
- [ ] 已设计
- [ ] 已开发
- [ ] 已实现

## 1. 背景

当前 `server` 已完成从“托管旧版手写静态页面”到“托管 `web-ui` 构建产物”的迁移：

- `web-ui` 使用 `Vite build` 输出到 `web/dist/`
- `server` 当前通过 `crates/server/src/app.rs` 中的 `ServeFile` / `ServeDir` 在运行时直接读取 `web/dist/`
- `README.md` 也已明确当前默认模式是“运行时静态托管”

这套方式对本地联调是友好的：

- 前端构建产物更新后，不需要重新打包进 Rust 二进制
- `onekey-tasks.yaml` 也已经在 `server` 启动前先执行 `build-web`

但它对发布分发并不理想：

- 发布态二进制仍依赖外部 `web/dist/`
- 部署时如果漏带静态目录，`server` 启动后虽然可运行，但 Web 页面资源会缺失
- 当前“debug / release”没有体现不同构建目标：调试偏联调效率，发布偏单二进制交付

因此需要补一轮专项改造，将模式切换为：

- `debug`
  - 继续使用运行时静态文件托管
- `release`
  - 改为将 `web/dist/` 构建产物嵌入 `server` 二进制

## 2. 目标

- 保持本地开发体验：
  - `debug` 构建下，`server` 仍直接从 `web/dist/` 读取文件
  - 前端只要重新构建到 `web/dist/`，无需重新嵌入资源即可继续联调
- 优化发布体验：
  - `release` 构建产出的 `server` 二进制自带前端静态资源
  - 运行发布包时不再依赖额外分发 `web/dist/`
- 保持现有前端产物约定不变：
  - 仍以 `web-ui -> web/dist/` 为唯一产物链路
- 保持现有 Web 访问入口不变：
  - `/`
  - `/app.js`
  - `/style.css`
  - `/assets/*`
  - `/chunks/*`
- 保持 `server` 业务 API、认证、WebSocket 与前端功能行为不受影响

## 3. 非目标

- 本轮不改回“默认依赖 Vite dev server 提供页面”的模式
- 本轮不调整 `web-ui` 的技术栈、目录结构或 API 调用方式
- 本轮不删除旧版 `web/static/`
- 本轮不顺带重做 `onekey-tasks.yaml` 的整体联调链路
- 本轮不把前端构建自动化扩展成复杂的 Cargo + Node 一体化流水线

## 4. 现状与问题拆分

### 4.1 当前静态资源只支持运行时读盘

现在 `crates/server/src/app.rs` 中的 `web_ui_router()` 直接基于 `web/dist/` 创建：

- `ServeFile(index.html)`
- `ServeFile(app.js)`
- `ServeFile(style.css)`
- `ServeDir(assets/)`
- `ServeDir(chunks/)`

这说明当前资源来源只有一种：

- **文件系统中的 `web/dist/`**

缺少：

- **发布态二进制内嵌资源来源**

### 4.2 当前发布包仍依赖外部静态目录

这会带来几个实际问题：

- 发布时需要同时携带二进制和 `web/dist/`
- 如果部署环境目录结构变化，静态资源路径可能失效
- “单二进制运行”的分发体验与当前项目形态不一致

### 4.3 当前静态路由实现偏硬编码

当前路由是手工列举的：

- `/`
- `/app.js`
- `/style.css`
- `/assets`
- `/chunks`

这在当前可工作，但后续如果 `web-ui` 产物形态发生细小变化，debug / release 两套模式容易产生路由重复和行为漂移。

因此本轮不应只“额外塞一个嵌入分支”，还应顺手把资源提供方式收敛为统一抽象，避免维护两套几乎相同的静态路由代码。

## 5. 规划范围

本次规划主要覆盖 `server` 与构建说明：

- `crates/server/src/app.rs`
  - 静态资源入口与 debug/release 分流
- `crates/server/Cargo.toml`
  - 嵌入资源所需依赖或构建配置
- 如有需要：
  - `crates/server/build.rs`
  - `crates/server/src/lib.rs`
  - 新增 `crates/server/src/web_ui.rs` 一类资源封装模块
- 文档与运行说明：
  - `README.md`
  - `docs_design/`
  - `docs_dev/`
- 验证补充：
  - `crates/server/tests/e2e.rs`
  - 或补充更聚焦的 server 侧静态资源测试

本轮原则上不改：

- `agent`
- `common`
- `web-ui/src/` 业务代码

除非实现阶段发现必须补充极少量构建产物约束说明。

## 6. 核心原则与约束

### 6.1 调试态优先保证联调效率

`debug` 的首要目标仍是：

- 改前端后快速构建到 `web/dist/`
- server 直接读取最新文件
- 避免每次本地联调都把静态资源重新嵌入 Rust 二进制

因此不应为了统一实现而牺牲调试效率。

### 6.2 发布态优先保证单二进制可运行

`release` 的首要目标是：

- 二进制自带前端页面
- 运行环境不依赖额外静态目录
- 部署时减少“漏拷贝前端产物”的风险

这也是本轮最核心的交付价值。

### 6.3 资源来源仍以 `web/dist/` 为唯一构建输入

无论最终采用哪种嵌入方式，本轮都应坚持：

- `web-ui` 先构建为 `web/dist/`
- `server` 的发布态嵌入只消费 `web/dist/`

不建议直接从 `web-ui/src/` 或其他中间目录取资源，以免破坏现有构建边界。

### 6.4 发布态缺失产物时应尽早失败

如果 `release` 构建时 `web/dist/` 不存在或关键文件缺失，优先应在构建阶段暴露问题，而不是让用户在运行发布包后才看到 404 或空白页。

也就是说，本轮设计应倾向：

- **构建时 fail-fast**
- 而不是 **运行时静默缺资源**

### 6.5 debug / release 应共享同一套 URL 语义

虽然资源来源不同，但外部访问路径不应因模式不同而变化。

换句话说：

- 用户访问 `/` 的方式不变
- 前端引用的 `/app.js`、`/style.css`、`/assets/*`、`/chunks/*` 不变
- API 路由与页面路由组合关系不变

## 7. 建议实施阶段

### 阶段 1：收敛静态资源提供抽象

目标：

- 明确 `server` 需要一个统一的“Web UI 资源提供层”
- 让 debug / release 只在“资源读取方式”上分歧，而不是整套路由实现分叉

本阶段主要产出：

- 设计文档中明确资源提供抽象边界
- 决定静态入口代码放在 `app.rs` 还是独立模块
- 明确哪些路径必须被统一处理

### 阶段 2：补齐发布态嵌入链路

目标：

- 为 `release` 构建引入 `web/dist/` 嵌入能力
- 明确嵌入资源的来源、构建约束和缺失时的失败策略

本阶段需在设计中明确：

- 采用何种嵌入方案
  - 例如 `include_dir`
  - 或 `rust-embed`
  - 或 `build.rs + include_bytes!`
- 是否增加独立资源模块以统一 MIME / 路径查找
- `cargo build --release` 前对 `web/dist/` 的准备要求

这里要特别注意：

- 本轮优先考虑“清晰、稳定、最小侵入”的嵌入方案
- 不建议在尚未设计清楚前，就把自动 `npm build` 强塞进 Cargo 构建流程

### 阶段 3：保留调试态运行时托管

目标：

- `debug` 构建继续直接读取 `web/dist/`
- 保持当前联调方式基本不变

本阶段需要做到：

- 路由表与 release 保持一致
- 尽量复用同一套路径解析约束
- 避免 debug 分支和 release 分支出现资源名不一致

### 阶段 4：验证与文档回归

目标：

- 补齐 debug / release 两套使用说明
- 验证发布包在缺少外部 `web/dist/` 时仍能正常提供页面
- 确认本地联调链路未回退

建议验证项：

- `cd web-ui && npm run build`
- `cargo build -p onekey-files-server`
- `cargo build --release -p onekey-files-server`
- 运行 debug server，确认读取磁盘中的 `web/dist/`
- 运行 release server，确认即使临时移走运行目录下的 `web/dist/`，页面仍可打开

## 8. 风险与待决策问题

### 8.1 嵌入方案选型

设计阶段需要在以下方向中选一个主方案：

- 使用现成 crate 做目录嵌入
- 使用 `build.rs` 生成 Rust 代码 / 常量
- 使用更轻量的 `include_bytes!` 仅嵌入少量固定文件，再为目录资源单独处理

选型标准应重点看：

- 代码复杂度
- 维护成本
- 对 `assets/`、`chunks/` 目录的支持是否自然
- 是否便于显式校验缺失资源

### 8.2 构建前置约束如何表达

当前仓库已经通过：

- `onekey-tasks.yaml` 的 `build-web`
- `README.md` 中的手工构建说明

来保证 `web/dist/` 可用。

后续设计需要决定：

- 是继续沿用“先 `npm run build`，再 `cargo build --release`”的显式流程
- 还是在 release 构建阶段加更强的存在性检查

### 8.3 测试粒度

本轮需要决定是：

- 在现有 `e2e.rs` 中补静态资源模式验证
- 还是新增更聚焦的测试，仅验证资源解析与响应头

原则上应优先选择：

- 可稳定运行
- 不强依赖完整前端环境
- 能覆盖 debug / release 分支关键差异

## 9. 验收标准

- `debug` 构建下，`server` 继续从 `web/dist/` 运行时读取前端资源
- `release` 构建下，`server` 可直接从二进制内嵌资源提供前端页面
- 发布态运行时不再要求额外携带 `web/dist/`
- 静态页面访问入口与现有 API / WebSocket 路径不发生破坏性变化
- 若发布构建缺少必需前端产物，构建阶段能明确暴露问题
- `README.md` 与本地联调说明完成同步

## 10. 后续衔接

按照仓库约定，本规划完成后，下一步应顺序进入：

1. `docs_design/`
   - 沉淀嵌入方案选型、模块边界、debug/release 分流策略、失败策略
2. `docs_dev/`
   - 沉淀具体修改文件、任务拆分、验证命令、回归清单
3. `code`
   - 按已确认设计实施代码修改

本文件只回答：

- 要做什么
- 为什么做
- 范围和顺序是什么

不在本阶段提前锁死具体实现细节。
