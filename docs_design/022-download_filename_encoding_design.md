# 下载文件名编码修复设计

本文件基于 `docs_plan/022-download_filename_encoding_plan.md`，用于定义下载文件名乱码问题的修复方案。

## 1. 问题定义

当前 server 在下载响应头中仅输出：

- `attachment; filename="原始文件名"`

该做法的问题在于：

- `filename` 参数历史上主要面向 ASCII / 受限字符集
- 当文件名包含中文时，不同浏览器、代理或解析链路可能出现编码误判
- `HeaderValue` 也要求 header 值必须稳定可序列化

而前端当前逻辑已经优先解析：

- `filename*=UTF-8''...`

因此缺口是 server 未提供标准 UTF-8 文件名参数。

## 2. 设计目标

- 让 server 对所有下载响应统一输出兼容型 `Content-Disposition`
- 优先提供标准 UTF-8 文件名
- 同时保留 ASCII fallback，兼容较旧客户端
- 不改变现有下载 body 与流式传输逻辑

## 3. 核心设计

### 3.1 统一输出双文件名参数

所有下载响应统一输出：

```text
attachment; filename="fallback-name.zip"; filename*=UTF-8''%E5%BD%95%E9%9F%B3.zip
```

若为预览类 inline 响应，则仅替换 disposition type：

```text
inline; filename="fallback-name.txt"; filename*=UTF-8''...
```

其中：

- `filename`
  - 只放 ASCII fallback
- `filename*`
  - 使用 UTF-8 + percent-encoding

### 3.2 ASCII fallback 策略

fallback 的目标不是精确保真，而是：

- 合法
- 稳定
- 可被旧客户端接受

策略如下：

- 保留 ASCII 字母、数字、空格、`.`、`-`、`_`、`(`、`)`、`[`、`]`
- 其他字符统一替换为 `_`
- 若结果为空或只包含空白，则回退为 `download`

这样可以保证：

- 不会因为中文、引号、分号等字符导致 header 非法
- 仍尽量保留扩展名与基础可读性

### 3.3 UTF-8 编码策略

`filename*` 按 UTF-8 字节序列做 percent-encoding。

示例：

- `录音.zip`
  - `filename*=UTF-8''%E5%BD%95%E9%9F%B3.zip`

第一版直接在 server 内实现轻量编码函数，不额外引入下载协议变化。

## 4. 影响范围

- `GET /api/agents/{agent_id}/file/download`
- `GET /api/agents/{agent_id}/file/content`
- `POST /api/agents/{agent_id}/file/download-zip`

以上三类响应都通过统一 helper 构造 header，因此修复一次即可全部生效。

## 5. 测试设计

补充 server 侧单元测试，验证：

1. 中文文件名会产生：
   - 合法 ASCII fallback
   - 正确的 `filename*`
2. ASCII 文件名仍可正常输出，不影响现有行为

同时补一条 server e2e，直接走真实 HTTP 下载链路，验证：

1. 单文件下载响应头包含正确的中文 `filename*`
2. `Download as Zip` 响应头包含正确的中文 `filename*`
3. 响应体内容本身仍可正常下载与解包

不要求本轮新增前端测试，因为前端解析 `filename*` 的逻辑已存在且边界清晰。

## 6. 验收标准

- `Content-Disposition` 对中文文件名不再丢失或乱码。
- 前端保持现状即可解析出正确中文名。
- 单文件下载与 `Download as Zip` 均复用同一修复逻辑。
