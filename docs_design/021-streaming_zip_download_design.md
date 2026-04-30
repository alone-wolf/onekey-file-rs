# 流式 Zip 下载设计

本文件基于 `docs_plan/021-streaming_zip_download_plan.md`，用于定义“目录 / 多选内容直接下载为 zip”的完整方案。

本次设计的核心约束是：

- 本轮实现必须同时覆盖后端与 `web-ui`
- 单文件直接下载与“打包后下载”必须在语义和代码职责上清晰分层
- 复用现有下载 relay 能力，但不复用现有“先落盘再生成 zip 文件”的任务接口

一句话概括：

> 新增一条“Streaming Zip Download”链路，使 agent 能边压缩边通过既有下载数据通道回传，`web-ui` 新增 `Download as Zip` action 直接接入该链路。

## 1. 背景与问题

当前系统已经有两条相邻但不等价的能力：

- **直接下载**
  - 面向单个已存在文件
  - 通过 `transfer.download.start/chunk/end` 实现流式中转
- **Zip 任务**
  - 面向一个或多个文件/目录
  - 在 agent 本地生成 zip 文件
  - 需要用户后续再下载该 zip

这导致以下问题：

- 选择目录时，当前 `Download` 不适用
- 选择多个文件时，当前 `Download` 更像依次下载多个文件，而不是导出一个归档包
- 使用 `Zip` 任务再下载时，用户需要等待远端完整落盘
- `Zip` 任务要求目标路径可写，不适合只读 root 的“导出下载”场景

因此需要补一条新的“导出型下载”链路。

## 2. 设计目标

- 支持单目录、多文件、多目录混合选择下载为一个 zip
- 无需在 agent 上先落盘完整 zip 文件
- server 继续保持中转，不整包缓存 zip 内容
- `web-ui` 提供独立的 `Download as Zip` action
- 单文件 `Download` 保持原有语义，不被流式 zip 逻辑污染
- 为只读 root 提供“可读即可下载为 zip”的能力

## 3. 非目标

- 本轮不支持跨 agent 聚合打包
- 本轮不支持 `tar` / `7z` / `rar`
- 本轮不实现断点续传
- 本轮不要求浏览器必须做到原生“边下边存”
- 本轮不移除现有 `Zip` 任务

## 4. 核心设计结论

### 4.1 保留三类不同能力

本次设计明确保留三条独立语义：

1. **Download**
   - 下载单个已存在文件
2. **Download as Zip**
   - 将当前选择内容动态打包后下载
3. **Zip**
   - 在 agent 上创建一个真实 zip 文件

这三者虽然都与“获取 zip/文件”有关，但目标不同：

- `Download`
  - 目标是读取一个现成文件
- `Download as Zip`
  - 目标是导出一个临时归档结果
- `Zip`
  - 目标是生成一个可长期保留的远端归档文件

### 4.2 复用 chunk 通道，不复用旧下载请求模型

当前直接下载通道的优点是：

- agent 已支持按 chunk 回传
- server 已支持通过 `transfer_id` 汇聚流并转成 HTTP response
- Web 已支持二进制响应消费

因此本次设计选择：

- **复用**
  - `transfer.download.chunk`
  - `transfer.download.end`
  - server 侧下载流注册与转发模型
- **新增**
  - 一个专门的“流式 zip 下载启动请求”
  - 一个专门的“流式 zip 下载 accept 响应”

这样既能减少后端改动范围，也能保持协议语义清晰。

### 4.3 新增读型能力 `download_zip`

当前 `zip` 能力本质上是写操作，因为它会在 agent 本地生成目标文件。

而 `Download as Zip` 本质上是读操作，因为它只读取选中内容并向外导出，不要求在 root 内新建文件。

因此本次设计建议新增 capability：

- `download_zip`

能力语义：

- 允许对当前 root 中的一个或多个源路径执行“流式 zip 导出下载”
- 不等价于 `zip`
- 不要求 root 可写

这样在能力建模上可得到更清晰的区分：

- `download`
  - 读取单个已存在文件
- `download_zip`
  - 读取多个路径并动态导出 zip
- `zip`
  - 在远端生成 zip 文件

## 5. 协议设计

## 5.1 新增消息类型

建议新增：

- `transfer.download.zip.start`
- `transfer.download.zip.accept`

继续复用：

- `transfer.download.chunk`
- `transfer.download.end`
- `transfer.cancel`

不新增专门的 zip chunk/end 类型，避免重复维护两套流式数据通道。

## 5.2 请求模型

建议新增 `StreamingZipDownloadStartRequest`：

```json
{
  "task_id": "uuid",
  "transfer_id": "uuid",
  "source_paths": ["/data/a", "/data/b.txt"],
  "download_name": "selected-items.zip"
}
```

字段说明：

- `task_id`
  - 用于日志、任务播种与后续问题排查
- `transfer_id`
  - 复用现有下载流管理
- `source_paths`
  - 参与 zip 构建的真实路径数组
- `download_name`
  - 最终返回给浏览器的文件名

第一版不建议引入更多 entry 命名策略字段，先保持最小模型。

## 5.3 Accept 响应模型

建议新增 `StreamingZipDownloadAcceptResponse`：

```json
{
  "task_id": "uuid",
  "transfer_id": "uuid",
  "file_name": "selected-items.zip",
  "size": null
}
```

其中：

- `file_name`
  - 用于 HTTP `Content-Disposition`
- `size`
  - 建议为 `Option<u64>`
  - 第一版通常为 `null`

不建议直接复用当前 `DownloadAcceptResponse`，因为它的 `size` 是必填且语义更偏向“读取现有单文件”。

## 5.4 错误与结束语义

行为建议如下：

- 启动阶段失败
  - 通过 request/response 错误直接返回
- 流式输出中途失败
  - 记录错误日志
  - 关闭对应下载流
  - HTTP 侧表现为下载中断
- 正常结束
  - 继续使用 `transfer.download.end`

第一版不额外为流式 zip 下载补任务面板生命周期展示；其本质仍是一次下载型动作，而不是后台持久任务。

## 6. HTTP API 设计

## 6.1 新增接口

建议新增：

- `POST /api/agents/{agent_id}/file/download-zip`

请求体：

```json
{
  "source_paths": [
    "/data/a",
    "/data/b"
  ],
  "download_name": "selected-items.zip"
}
```

响应：

- `200 OK`
- `Content-Type: application/zip`
- `Content-Disposition: attachment; filename="selected-items.zip"`
- `Transfer-Encoding: chunked` 或不显式设置 `Content-Length`

## 6.2 为什么用 `POST`

原因：

- `source_paths` 是数组，不适合 query string
- `download_name` 也应与源路径一起作为结构化请求体传递
- 浏览器通过 `fetch` 发起 `POST` 获取二进制响应是可行的

第一版接受“下载型接口使用 POST”的权衡，优先满足数据模型清晰与前端接入稳定。

## 6.3 与现有接口的边界

- `GET /file/download`
  - 仍只用于单文件下载
- `POST /file/zip`
  - 仍只用于创建远端 zip 文件
- `POST /file/download-zip`
  - 专门用于动态导出 zip

这样 API 边界清晰，不会把“导出”和“生成远端文件”混在一个接口里。

## 7. Agent 设计

## 7.1 总体方案

agent 收到 `transfer.download.zip.start` 后：

1. 校验所有 `source_paths`
2. 先返回 `transfer.download.zip.accept`
3. 在后台执行流式 zip 输出
4. 将生成的 zip 字节以 `transfer.download.chunk` 逐块发给 server
5. 完成后发送 `transfer.download.end`

## 7.2 压缩核心重构

当前 `archive.rs` 的 `zip_paths()` 直接写入 `File`。

建议把压缩核心重构为可写入任意 `Write` 的公共函数，例如：

- `write_zip_to_writer(writer, source_paths, roots)`

然后分别复用到：

- 现有 `zip_paths()`：写到磁盘文件
- 新的流式 zip 下载：写到一个分块输出 writer

这样可以避免复制两套目录遍历和 entry 写入逻辑。

## 7.3 后台执行模型

zip 目录遍历和压缩输出当前是同步风格，因此建议：

- 在 `spawn_blocking` 中执行压缩
- 通过线程安全通道把字节块送回 async 上下文
- async 上下文负责把块封装成 `transfer.download.chunk`

不建议直接在 async handler 里同步压缩，避免阻塞 Tokio runtime。

## 7.4 Chunk 输出策略

建议定义一个专门的 writer 适配器，其职责为：

- 接收 `ZipWriter` 写出的字节
- 以固定大小缓冲
- 缓冲达到阈值时推送一个 chunk
- 在 flush / finish 时发送尾块

建议初始块大小与当前下载接近，例如：

- `16 KiB` 或 `32 KiB`

这样可以降低 server 侧和前端的适配成本。

## 7.5 源路径与 entry 命名规则

第一版保持与现有 `zip_paths()` 尽量一致：

- 单个文件
  - 使用文件名作为 entry 名
- 单个目录
  - 使用目录名作为 zip 根目录名
- 多个源路径
  - 每个源路径都以自身 basename 作为 zip 根层 entry

这样可以最大程度保持与现有 `Zip` 任务的结果一致性。

## 7.6 失败处理

若任一源路径校验失败：

- 启动阶段直接失败，不开启下载流

若压缩过程中读取文件失败：

- 立即中断流式输出
- 记录失败日志
- 关闭下载流

第一版不承诺已经输出给浏览器的数据可回滚，这是流式下载的天然限制。

## 8. Server 设计

## 8.1 HTTP 层

新增 handler：

- `download_zip`

流程与当前 `stream_file_response()` 类似，但改为：

1. 创建 `task_id`
2. 创建 `transfer_id`
3. 注册下载流
4. 发送 `transfer.download.zip.start`
5. 等待 `transfer.download.zip.accept`
6. 将下载流组装为 HTTP response

## 8.2 响应头策略

建议：

- `Content-Type: application/zip`
- `Content-Disposition: attachment; filename="..."`

若 `size` 为空：

- 不设置 `Content-Length`

若后续某一版能预估大小，再允许补设 `Content-Length`，但第一版不依赖。

## 8.3 下载流复用

server 现有下载流模型已按 `transfer_id` 进行注册和转发。

本次设计不新增第二套流管理：

- 继续使用同一个 `downloads` map
- 继续用 `transfer.download.chunk/end` 驱动 HTTP body

这样 `download file` 与 `download as zip` 共享同一套数据面。

## 8.4 任务与日志

本次设计建议：

- 保留 `task_id`
  - 主要用于日志、排障、未来可扩展的可视化
- 不强制把 `Download as Zip` 做成任务面板中的完整长期任务项

日志上应明确区分事件种类，例如：

- `download_zip.started`
- `download_zip.completed`
- `download_zip.failed`

这样后续观察“单文件下载”和“动态 zip 导出”时不会混淆。

## 9. Web UI 设计

## 9.1 动作分层

本次设计明确采用以下 action 结构：

- `Download`
  - 仅用于单文件直接下载
- `Download as Zip`
  - 用于单目录
  - 用于多选文件
  - 用于文件 + 目录混合选择
- `Zip`
  - 用于在远端生成 zip 文件

其中：

- `Download` 和 `Download as Zip` 同属“导出下载”
- `Zip` 属于“远端文件操作”

这三个 action 不应互相覆盖语义。

## 9.2 命名与展示

本轮明确采用文案：

- `Download`
- `Download as Zip`

不采用：

- `Download Zip`

因为 `Download as Zip` 更准确表达“将当前选择内容作为 zip 下载”。

## 9.3 启用条件

建议规则：

- `canDownload`
  - 仅当选中项数量为 1 且该项是普通文件时为 `true`
- `canDownloadAsZip`
  - 选中项数量大于 1 时为 `true`
  - 或选中项数量为 1 且该项是目录时为 `true`
  - 且 root 支持 `download_zip`
- `canZip`
  - 仍按现有 `zip` 任务规则判断
  - 需要 root 支持 `zip`
  - 需要当前目标可写

这样可以得到清晰的职责划分：

- 单文件：`Download`
- 单目录：`Download as Zip`
- 多选：`Download as Zip`
- 远端归档落盘：`Zip`

第一版不建议为“单文件”同时启用 `Download as Zip`，避免出现无必要的重叠入口。

## 9.4 交互位置

建议同步更新：

- 工具栏按钮
- 右键菜单动作列表

推荐表现：

- 选中单文件时
  - 显示可用 `Download`
  - `Download as Zip` 禁用或不展示
- 选中单目录时
  - `Download` 禁用
  - `Download as Zip` 可用
- 多选时
  - `Download` 禁用
  - `Download as Zip` 可用

是否“禁用显示”还是“直接隐藏”，由现有动作栏风格决定；本设计更偏向：

- 工具栏保留按钮但按条件禁用
- 右键菜单只展示当前语义可用的动作

## 9.5 Tooltip 与文案

建议：

- `Download`
  - `Download selected file`
- `Download as Zip`
  - `Download selected items as a zip archive`

当 `Download as Zip` 禁用时，可进一步使用禁用态 tooltip 表达原因，例如：

- `Select a folder or multiple items`
- `Current root does not allow zip download`

## 9.6 前端 API 封装

建议新增：

- `downloadVirtualSelectionAsZip()`
- `downloadZipResponse()`

与现有：

- `downloadVirtualFileResponse()`

形成并列。

不建议把“单文件下载”和“流式 zip 下载”塞进同一个 API helper 中做隐式判断。

## 9.7 浏览器下载策略

第一版继续允许前端使用：

- `fetch`
- `response.blob()`
- `URL.createObjectURL()`
- `<a download>`

这样虽然不等价于浏览器原生流式落盘，但足以完成功能闭环。

后续若需要更强体验，再评估：

- 下载票据
- cookie 模式下载入口
- 浏览器流式写盘方案

## 10. 能力与资源模型调整

建议把 `download_zip` 纳入 root capability 集合。

推荐语义：

- 只读 root
  - 可支持 `download`
  - 可支持 `download_zip`
  - 不支持 `zip`
- 可写 root
  - 可支持 `download`
  - 可支持 `download_zip`
  - 可支持 `zip`

这样资源能力对用户也更容易解释：

- `Download as Zip` 是导出能力
- `Zip` 是远端写操作能力

## 11. 兼容性与迁移

## 11.1 向后兼容

本次设计不替换现有接口：

- 旧的 `GET /file/download` 保持不变
- 旧的 `POST /file/zip` 保持不变

新增接口与新增 capability 都以增量方式接入。

## 11.2 前端迁移策略

前端在本轮内同步改造：

- 新增 `Download as Zip` action
- 重写 `Download` 的启用条件，使其收敛为单文件语义
- 保留现有 `Zip` action

这样用户层面可直接理解：

- 现在系统对“下载文件”和“下载为 zip”做了明确区分

## 12. 验收标准

- 单文件下载仍保持现有行为稳定
- 单目录可通过 `Download as Zip` 直接下载为 zip
- 多选文件可通过 `Download as Zip` 直接下载为 zip
- 文件 + 目录混合选择可通过 `Download as Zip` 直接下载为 zip
- 只读 root 在具备 `download_zip` 时可正常使用该能力
- `Zip` 任务仍保持“远端生成 zip 文件”的既有行为
- `web-ui` 中 `Download` 与 `Download as Zip` 的启用条件清晰、互不混淆
- server 不整包缓存 zip 内容

## 13. 实施建议

建议按以下顺序落地：

1. `common`
   - 新增 capability 和协议模型
2. `agent`
   - 抽出 writer 版 zip 构建逻辑
   - 新增流式 zip 下载处理逻辑
3. `server`
   - 新增 HTTP handler 与启动请求转发
4. `web-ui`
   - 新增 `Download as Zip` action
   - 调整按钮启用条件和 tooltip
   - 接入新接口
5. 联调
   - 单文件
   - 单目录
   - 多文件
   - 混合选择
   - 只读 root

## 14. 对应开发文档

下一步应在 `docs_dev/` 中补充：

- 协议与模型改造任务包
- agent 流式 zip 任务包
- server HTTP relay 任务包
- web-ui 动作拆分与接入任务包
