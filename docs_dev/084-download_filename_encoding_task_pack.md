# T88: 下载文件名编码修复任务包

## 状态

- [x] 已编写（2026-04-10）
- [x] 已完成（2026-04-10）
- 对应规划: `docs_plan/022-download_filename_encoding_plan.md`
- 对应设计: `docs_design/022-download_filename_encoding_design.md`

## 目标

基于 `docs_design/022-download_filename_encoding_design.md`，修复中文文件名下载乱码问题，并确保单文件下载与 `Download as Zip` 同步生效。

## 范围

- server 下载响应头构造逻辑
- server 最小单元测试
- 文档状态回写

## 非范围

- 不修改 agent 协议
- 不修改前端下载触发方式
- 不改造浏览器端存盘能力

## T88.1: 统一下载响应头编码

### 状态

- [x] 已完成（2026-04-10）

### 实施步骤

1. 在 `handlers.rs` 中抽取 `Content-Disposition` 构造 helper。
2. 为 `filename` 生成 ASCII fallback。
3. 为 `filename*` 生成 UTF-8 percent-encoded 值。
4. 让单文件下载、预览响应、流式 zip 下载统一复用该逻辑。

### 验收标准

- 任意非 ASCII 文件名都不会导致 header 构造失败。
- 响应头同时包含 `filename` 与 `filename*`。

## T88.2: 补充最小测试

### 状态

- [x] 已完成（2026-04-10）

### 实施步骤

1. 增加 server 单元测试覆盖 UTF-8 文件名。
2. 增加 ASCII 文件名回归断言。
3. 增加一条真实 HTTP 下载链路 e2e，覆盖单文件下载与 `Download as Zip`。

### 验收标准

- 测试可直接验证 header 字段内容。
- 中文文件名编码结果稳定。
- 真实下载接口返回的响应头与响应体都通过验证。

## T88.3: 验证与收口

### 状态

- [x] 已完成（2026-04-10）

### 建议验证

- `cargo test -p onekey-files-server`

### 完成说明

- 已完成响应头编码修复。
- 已补充 server 单元测试与真实 HTTP 下载链路 e2e，并执行针对性验证。
