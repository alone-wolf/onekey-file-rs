# 下载文件名编码修复规划

## 状态

- [x] 已规划（2026-04-10）
- [x] 已设计（2026-04-10）
- [x] 已开发（2026-04-10）
- [x] 已实现（2026-04-10）

## 1. 背景

当前下载响应在 `Content-Disposition` 中仅输出：

- `filename="..."`

当文件名或 `Download as Zip` 的归档名包含中文等非 ASCII 字符时，浏览器或中间层可能把 UTF-8 字节按 Latin-1 解释，最终出现：

- `录音` -> `å½é³`

前端现有下载文件名解析逻辑已经优先支持：

- `filename*=UTF-8''...`

因此本次修复的重点应放在 server 响应头编码，而不是前端二次兜底。

## 2. 目标

- 修复中文及其他非 ASCII 文件名下载乱码问题。
- 同时覆盖单文件下载与 `Download as Zip`。
- 保持现有前端下载流程不变，仅让 server 输出更标准的响应头。
- 为旧客户端保留 ASCII fallback 文件名。

## 3. 非目标

- 本轮不改造浏览器侧下载方式。
- 本轮不修改 agent 侧文件名来源逻辑。
- 本轮不引入新的下载协议类型。

## 4. 方案范围

- `crates/server/src/handlers.rs`
  - 统一构造符合 RFC 5987 的 `Content-Disposition`
- `crates/server` 测试
  - 增加最小验证，覆盖 UTF-8 文件名场景
- `docs_design/022-download_filename_encoding_design.md`
- `docs_dev/084-download_filename_encoding_task_pack.md`

## 5. 实施顺序

1. 在设计文档中明确 header 生成规则。
2. 在 server 中抽出统一的 `Content-Disposition` 构造逻辑。
3. 输出：
   - `filename="ASCII fallback"`
   - `filename*=UTF-8''percent-encoded`
4. 补充测试，确认中文文件名场景可被正确暴露给前端。
5. 运行最小验证并回写状态。

## 6. 验收标准

- 单文件下载响应头包含 `filename*=` UTF-8 编码值。
- `Download as Zip` 响应头包含 `filename*=` UTF-8 编码值。
- ASCII fallback 始终为合法 header 值，不因中文导致 header 构造失败。
- 前端现有 `deriveDownloadFileName()` 可优先解析出正确中文文件名。
