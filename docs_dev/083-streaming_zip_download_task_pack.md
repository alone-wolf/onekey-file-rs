# T83-T87: 流式 Zip 下载任务包

## 状态

- [x] 已编写（2026-04-09）
- [x] 已完成（2026-04-09）
- 对应规划: `docs_plan/021-streaming_zip_download_plan.md`
- 对应设计: `docs_design/021-streaming_zip_download_design.md`

## 目标

基于 `docs_design/021-streaming_zip_download_design.md`，补齐“目录 / 多选内容直接下载为 zip”的完整开发任务包。

本任务包要求在同一轮改造中完成以下闭环：

- `common` 增加 streaming zip download 协议与能力模型
- `agent` 支持边压缩边通过下载通道输出 zip 数据
- `server` 提供 `POST /api/agents/{agent_id}/file/download-zip` HTTP 入口
- `web-ui` 新增 `Download as Zip` action，并与 `Download` / `Zip` 语义分层

## 范围

- 新增 `download_zip` capability
- 新增 `transfer.download.zip.start / accept`
- agent 侧 streaming zip writer 与 runtime 接入
- server 侧 HTTP relay 与 handler
- `web-ui` 动作拆分、按钮启用条件、tooltip、API 封装
- 最小回归验证与文档同步

## 非范围

- 不支持跨 agent 聚合打包
- 不移除现有 `Zip` 任务
- 不在本轮实现浏览器原生边下边存
- 不引入新的大型前端组件库
- 不扩展 `tar` / `7z` / `rar`

## 统一约束

- 单文件 `Download` 仍只用于单个普通文件。
- `Download as Zip` 与 `Zip` 必须保持不同语义，不得在代码上重新混回一个大函数。
- `download_zip` 应视为读型 capability，不应依赖 root 可写。
- server 不得整包缓存 zip 内容。
- 如实现过程中设计边界变化，应先同步 `docs_design/021-streaming_zip_download_design.md` 再继续编码。

## 建议改动范围

- `crates/common/src/protocol.rs`
- `crates/common/src/task.rs`
- `crates/common/src/model.rs`
- `crates/agent/src/archive.rs`
- `crates/agent/src/runtime.rs`
- `crates/server/src/app.rs`
- `crates/server/src/handlers.rs`
- `crates/server/src/state.rs`
- `crates/server/tests/e2e.rs`
- `web-ui/src/types/api.ts`
- `web-ui/src/types/resources.ts`
- `web-ui/src/api/files.ts`
- `web-ui/src/api/virtual-fs.ts`
- `web-ui/src/composables/useFileActions.ts`
- `web-ui/src/components/actionbar/ActionBar.vue`
- 如有必要补充：
  - `web-ui/src/**/*.test.ts`
  - `crates/**/tests/*`

---

## T83: 扩展 `common` 协议与 capability 模型

### 状态

- [x] 已完成（2026-04-09）

### 目标

先把 streaming zip download 的公共协议和资源能力模型补齐，为 agent / server / web-ui 提供统一类型基础。

### 实施步骤

1. 在 capability 模型中新增 `download_zip`。
2. 在 `common` 中新增：
   - `transfer.download.zip.start`
   - `transfer.download.zip.accept`
3. 新增请求 / 响应模型：
   - `StreamingZipDownloadStartRequest`
   - `StreamingZipDownloadAcceptResponse`
4. 让 accept 响应支持未知大小语义，避免强依赖 `Content-Length`。
5. 检查与现有 `DownloadAcceptResponse`、`ZipRequest` 的边界是否清晰且无字段歧义。

### 验收标准

- `common` 已存在独立的 streaming zip download 协议模型。
- `download_zip` capability 可被前后端共同识别。
- 单文件下载与动态 zip 下载不再共用同一个启动请求类型。

### 完成说明

- 已新增 `download_zip` capability。
- 已新增 `transfer.download.zip.start / transfer.download.zip.accept`。
- 已补充 `DownloadZipRequest`、`StreamingZipDownloadStartRequest`、`StreamingZipDownloadAcceptResponse`。

---

## T84: 实现 agent 侧流式 zip 输出链路

### 状态

- [x] 已完成（2026-04-09）

### 目标

让 agent 在不先写出完整 zip 文件的前提下，将多个源路径动态压缩并通过现有下载 chunk 通道回传给 server。

### 实施步骤

1. 抽取 `archive.rs` 中的公共压缩核心，使其支持写入任意 `Write`。
2. 保留现有 `zip_paths()` 写盘能力，改为复用新的 writer 抽象。
3. 新增面向 streaming zip 的 writer 适配器：
   - 支持内部缓冲
   - 支持固定大小 chunk 输出
   - 支持 finish / flush 时输出尾块
4. 在 `runtime.rs` 中新增 `transfer.download.zip.start` 处理分支。
5. 使用 `spawn_blocking` 执行压缩，避免阻塞 async runtime。
6. 将产出的字节封装为现有 `transfer.download.chunk` 并在完成后发送 `transfer.download.end`。
7. 补齐失败日志，明确区分 `download` 与 `download_zip` 事件。

### 验收标准

- agent 能对多路径边压缩边输出 chunk。
- 现有 `zip` 写盘能力不回退。
- 压缩逻辑不阻塞主异步消息处理路径。
- 启动阶段校验失败与流中失败都能给出可观察日志。

### 完成说明

- 已将 `archive.rs` 重构为可写入任意 `Write` 的 zip 输出实现。
- 已新增 agent 侧 `transfer.download.zip.start` 处理分支。
- 已通过 `spawn_blocking` + chunk writer 输出流式 zip 数据。

---

## T85: 实现 server 侧 `download-zip` HTTP relay

### 状态

- [x] 已完成（2026-04-09）

### 目标

让 server 能把 agent 的 streaming zip 输出接成一个标准 HTTP 下载响应，并复用现有下载流注册与转发模型。

### 实施步骤

1. 在 `app.rs` 注册：
   - `POST /api/agents/{agent_id}/file/download-zip`
2. 在 `handlers.rs` 新增 `download_zip` handler。
3. 参考现有 `stream_file_response()`：
   - 创建 `task_id`
   - 创建 `transfer_id`
   - 注册下载流
   - 发送 `transfer.download.zip.start`
   - 等待 `transfer.download.zip.accept`
   - 返回 HTTP streaming response
4. 设置响应头：
   - `Content-Type: application/zip`
   - `Content-Disposition`
   - 当 `size` 为空时不设置 `Content-Length`
5. 继续复用现有 `downloads` map 与 `transfer.download.chunk/end` 路由。
6. 补充最小 e2e：
   - 单目录
   - 多文件
   - 混合选择

### 验收标准

- `POST /file/download-zip` 可返回可下载的 zip 响应。
- server 不整包缓存 zip 内容。
- 与现有 `GET /file/download` 可并存，语义无混淆。
- 至少有一组 server/e2e 验证 streaming zip 闭环。

### 完成说明

- 已新增 `POST /api/agents/{agent_id}/file/download-zip`。
- 已复用现有下载流注册与 `transfer.download.chunk/end` 路由。
- 已在 server e2e 中覆盖 streaming zip 下载闭环。

---

## T86: 接入 `web-ui` 的 `Download as Zip` 动作拆分

### 状态

- [x] 已完成（2026-04-09）

### 目标

在 `web-ui` 中把“单文件下载”和“流式 zip 下载”拆成两个独立 action，并把 `Download as Zip` 接到新后端接口。

### 实施步骤

1. 在前端资源能力模型中接入 `download_zip`。
2. 在 `api/files.ts` / `api/virtual-fs.ts` 中新增对应 API helper。
3. 在 `useFileActions.ts` 中拆分：
   - 单文件直接下载函数
   - `Download as Zip` 函数
4. 调整启用条件：
   - `Download` 仅单文件
   - `Download as Zip` 用于单目录 / 多选 / 混合选择
   - `Zip` 继续保留远端写盘语义
5. 更新工具栏与右键动作列表中的文案、tooltip 与禁用逻辑。
6. 如有必要补最小前端测试，覆盖：
   - action 可用条件
   - 目录/多选时路由到 `Download as Zip`
   - 单文件时仍走 `Download`

### 验收标准

- 用户在 `web-ui` 中可见独立的 `Download as Zip` action。
- `Download` 与 `Download as Zip` 的启用条件清晰且互不打架。
- `Zip` 继续表示“在远端创建 zip 文件”。
- 前端能成功触发后端 `download-zip` 接口并完成下载。

### 完成说明

- 已在 `web-ui` 中新增 `Download as Zip` action。
- 已拆分单文件直接下载与流式 zip 下载 helper / 可用条件。
- 已保留现有 `Zip` 远端写盘动作语义。

---

## T87: 执行联调、回归与文档收口

### 状态

- [x] 已完成（2026-04-09）

### 目标

对 streaming zip download 的主链路做一轮最小但完整的验证，并收口相关文档与说明。

### 建议验证点

- 单文件：
  - `Download` 仍正常
- 单目录：
  - `Download as Zip` 可用
- 多文件：
  - `Download as Zip` 可用
- 文件 + 目录混合选择：
  - `Download as Zip` 可用
- 只读 root：
  - `download_zip` 可用时可下载
  - `Zip` 仍受写权限约束
- 现有 `Zip` 任务：
  - 行为不回退

### 最终验证

- `cargo test --workspace`
- `cd web-ui && npm run typecheck`
- `cd web-ui && npm run test`
- `cd web-ui && npm run build`

### 验收标准

- 前后端 streaming zip download 主链路可用。
- 单文件下载与远端 zip 任务均未回退。
- 文档中的 action 命名、能力命名与接口命名保持一致。

### 完成说明

- 已执行 `cargo test --workspace`。
- 已执行 `cd web-ui && npm run typecheck && npm run test && npm run build`。
- 主链路与现有下载 / zip 任务均已完成回归验证。
