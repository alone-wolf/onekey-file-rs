# Server 任务历史 JSONL 持久化设计

## 背景

当前 server 的任务状态只保存在内存中：

- `tasks: RwLock<HashMap<String, TaskSummary>>`

这意味着：

- server 重启后任务历史全部丢失
- 已完成的 hash / zip / unzip / upload 等任务无法跨重启查询
- Web 任务面板只能看到当前进程生命周期内的任务

在当前单用户模型下，任务不需要做复杂的多租户隔离，因此适合先引入一个轻量、可审计、可恢复的本地持久化方案。

## 目标

- 让 server 在本地持久保存任务历史。
- server 重启后能够恢复任务快照。
- 保持现有内存读模型不变，不影响在线查询性能。
- 使用简单、透明、易排查的 `JSONL` 格式。

## 非目标

- 本设计一期不实现数据库存储。
- 本设计一期不实现任务删除、归档分页或历史检索系统。
- 本设计一期不实现自动压缩、rotation 或 compaction。
- 本设计不改变现有 Web/API 的任务查询模型。

## 设计原则

### 1. 内存仍然是在线读模型

当前 `list_tasks` / `get_task` 都直接读取内存中的 `tasks` 映射，这个模型应继续保留。

原因：

- 在线读取简单直接
- 不需要每次请求都扫描文件
- 现有代码改动最小

### 2. JSONL 作为追加型持久化日志

任务历史文件采用 JSONL：

- 每行一条 JSON
- 顺序追加
- 启动时按行回放恢复

原因：

- 结构简单，便于人工排查
- 不依赖额外服务
- 适合单机单用户模型

### 3. 保存任务快照，而不是事件增量

建议每次写入保存完整 `TaskSummary` 快照，而不是只记录某次状态变化事件。

原因：

- 恢复逻辑最简单
- 同一个 `task_id` 只需取最后一条
- 字段演进更容易兼容
- 不需要维护额外 event replay 规则

## 数据模型

建议新增持久化记录结构：

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaskHistoryRecord {
    pub record_type: String,
    pub task: TaskSummary,
}
```

建议固定：

- `record_type = "task_snapshot"`

之所以包一层，而不是直接把 `TaskSummary` 一行一条写进去，是为了给后续扩展预留空间，例如：

- 文件版本标记
- rotation 标记
- 元数据记录

## JSONL 示例

```json
{"record_type":"task_snapshot","task":{"task_id":"4a9d...","agent_id":"agent-01","kind":"file.hash.request","status":"accepted","path":"/data/big.iso","message":null,"result":null,"updated_at":"2026-03-31T12:00:00Z"}}
{"record_type":"task_snapshot","task":{"task_id":"4a9d...","agent_id":"agent-01","kind":"file.hash.request","status":"running","path":"/data/big.iso","message":"hash running","result":null,"updated_at":"2026-03-31T12:00:01Z"}}
{"record_type":"task_snapshot","task":{"task_id":"4a9d...","agent_id":"agent-01","kind":"file.hash.request","status":"completed","path":"/data/big.iso","message":"hash completed","result":{"path":"/data/big.iso","algorithm":"sha256","digest":"...","size":123456789},"updated_at":"2026-03-31T12:00:10Z"}}
```

恢复时，同一个 `task_id` 以后出现的记录覆盖之前的记录。

## 核心架构

建议新增 `server/task_history` 模块，负责：

1. 初始化时加载 JSONL 历史
2. 运行时异步顺序写入 JSONL

建议结构：

- `TaskHistoryStore`
- `TaskHistoryRecord`
- `load_task_history`
- `spawn_task_history_writer`

## 启动恢复流程

server 启动时：

1. 读取配置中的 `task_history_path`
2. 若未配置，则禁用持久化，保持现状
3. 若已配置且文件存在：
   - 按行读取
   - 逐行反序列化 `TaskHistoryRecord`
   - 把 `task.task_id` 作为 key 写入 `HashMap`
   - 后出现的相同 `task_id` 覆盖之前的快照
4. 用恢复出的 `HashMap<String, TaskSummary>` 初始化 `AppState.tasks`

这样 server 启动后，`GET /api/tasks` 与 `GET /api/tasks/:task_id` 可直接返回历史任务。

## 运行时写入流程

建议不要在多个状态更新点直接自己打开文件写入，而是采用单 writer 模型：

1. `AppState` 初始化时创建一个 `mpsc::Sender<TaskSummary>`
2. 启动一个后台 writer task
3. 每次任务状态更新后，把最新 `TaskSummary` 发给 writer
4. writer 顺序序列化并 append 到 JSONL

这样做的好处：

- 避免并发写文件竞争
- 保证每行写入顺序可预测
- 后续要加 flush 策略或 rotation 时更容易扩展

## 接入点

当前任务快照的主要更新点有：

- `seed_task`
- `store_task_status`
- `fail_task`

建议这三处在更新完内存任务映射后，都调用统一的持久化接口：

- `persist_task_summary(&summary)`

### seed_task

写入一条 `accepted` 快照。

### store_task_status

写入最新状态快照，例如：

- `running`
- `completed`
- `failed`

### fail_task

写入一条失败快照，确保“任务刚 seed 后就 dispatch 失败”的情况也能被持久记录。

## 配置建议

建议在 `ServerConfig` 中增加：

```rust
pub task_history_path: Option<PathBuf>
```

环境变量建议：

```bash
ONEKEY_TASK_HISTORY_PATH=/var/lib/onekey-files/tasks.jsonl
```

第一版不必引入复杂 flush 策略配置。默认策略建议：

- 每次 append 后 flush
- 不强制每次 `fsync`

这样在可靠性和实现复杂度之间取得平衡。

## API 行为

第一版无需新增 API。

现有接口继续不变：

- `GET /api/tasks`
- `GET /api/tasks/:task_id`

区别只在于：

- server 重启后仍然能返回历史任务
- 任务面板可读取跨重启的历史结果

## 错误处理策略

### 启动加载失败

若 JSONL 文件存在但内容损坏，建议：

- 记录明确日志
- 尽量跳过单行损坏记录，继续加载后续记录
- 不因为单条坏行导致整个 server 无法启动

这是因为单用户场景下，可用性优先于绝对严格失败。

### 运行时写入失败

若 append 失败，建议：

- 记录错误日志
- 不中断内存任务更新
- 不影响 HTTP / WS 主流程

也就是说，持久化失败不应拖垮在线功能。

## 一致性说明

该设计是“最终一致”的本地持久化模型：

- 内存先更新
- 文件后追加

可能存在极短窗口内：

- 任务在内存里已经可见
- 但尚未落入 JSONL

在当前单机单用户模型下，这是可接受的折中。

## 性能与文件增长

一期先接受 JSONL 文件持续增长：

- 单用户任务量有限
- 单条 `TaskSummary` 体积较小
- `result` 目前也主要是 hash 结果，大小可控

后续若任务量增大，可再演进：

- 文件 rotation
- compaction
- 按日期拆分
- 仅加载最近 N 天历史

这些都不应进入本次第一版。

## 测试建议

至少增加以下验证：

### 1. 历史恢复

- 构造若干 `TaskHistoryRecord`
- 写入临时 JSONL
- 初始化 `AppState`
- 验证 `list_tasks` / `get_task` 可恢复最后快照

### 2. 重复 task_id 覆盖

- 为同一 `task_id` 写入多条不同状态
- 恢复后应只保留最后一条

### 3. 损坏行容错

- JSONL 中夹杂非法 JSON 行
- server 仍能恢复其余合法记录

### 4. 运行时写入

- 调用 `seed_task` / `store_task_status` / `fail_task`
- 检查 JSONL 是否追加了对应快照

## 实施建议

推荐拆分为 4 个开发任务：

1. 配置与历史模块骨架
2. 启动恢复接入 `AppState`
3. 运行时写入接入任务状态更新点
4. 恢复与写入测试

## 结论

在当前单用户模型下，最合适的方案是：

- 保留现有内存任务读模型
- 新增 JSONL 追加型任务快照持久化
- 启动时回放恢复
- 运行时通过单 writer 顺序写入

这个方案实现简单、风险低、便于排查，且足以满足“server 保存 task 历史”的目标。
