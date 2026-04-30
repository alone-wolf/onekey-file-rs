# 任务系统抽取为独立 Crate 的规划

## 1. 文档定位

本文件用于规划如何把当前散落在 `common`、`server`、`web-ui` 之间的任务系统能力，逐步抽取为一个独立的 Rust crate。

这里的“独立 crate”目标不是马上做成一个万能后台任务平台，而是先把当前项目里已经稳定存在、并且未来会继续复用的任务领域能力沉淀成库。

本规划主要回答三个问题：

- 当前任务系统是否值得抽离
- 抽离后的 crate 应该承担哪些职责
- 应该按什么顺序迁移，才能避免抽象过早和改动过重

## 2. 背景与现状

当前任务系统相关能力分散在多个位置：

- `crates/common`
  - 任务状态枚举
  - 任务状态载荷
  - 任务摘要模型
- `crates/server`
  - 任务播种
  - 状态更新
  - 内存存储
  - JSONL 历史持久化
  - 等待任务完成
  - 任务事件广播
- `web-ui`
  - 任务列表展示
  - 任务事件消费
  - 任务视图排序与分组

随着 `hash`、`zip/unzip`、上传/下载、跨 agent 复制等能力加入，任务系统已经不是一个临时辅助结构，而是逐渐变成一条明确的横切能力线。

这说明它开始具备“抽成独立库”的价值。

## 3. 为什么值得抽成 crate

### 3.1 任务领域已经形成稳定边界

当前系统里已经出现以下稳定概念：

- 任务状态
- 任务生命周期
- 任务结果
- 任务等待
- 任务快照存储
- 任务事件投递
- 任务列表查询

这些概念都不是某一个 API handler 私有的，而是被多个模块共同依赖。

### 3.2 后续能力会继续复用任务体系

当前已有或明显会继续出现的任务包括：

- hash
- upload
- download
- zip
- unzip
- cross-agent copy
- 后续可能的 search / sync / scan / import / export

如果每次都在 `server/state.rs` 里继续堆逻辑，后面会越来越难维护。

### 3.3 任务系统和传输系统虽然相关，但不是同一个层次

上传、下载、复制等场景会依赖传输，但：

- 传输是数据面能力
- 任务是控制面和状态面能力

把任务系统沉淀成库之后，传输、搜索、同步等不同业务都可以复用同一套任务生命周期管理。

## 4. 这个 crate 应不应该做成“通用后台任务库”

结论：**不建议直接做成万能后台任务库，也不建议把它限制成纯文件系统专用库。**

更合适的方向是：

- 做一个 **通用任务内核 crate**
- 再由文件系统场景在其上叠加领域字段和编排逻辑

### 4.1 为什么不能太窄

如果把它直接做成“文件任务库”，就会把很多本来可以复用的能力写死：

- 状态机
- 父子任务关系
- 任务结果承载
- 存储接口
- 超时与关单
- 任务投影视图

后续搜索任务、审计任务、同步任务也会需要这些能力。

### 4.2 为什么也不能太泛

如果一上来就把它做成类似通用 job queue / workflow engine，会带来几个问题：

- 抽象会过早
- API 会偏空
- 很容易为了“通用”牺牲当前项目真实需求
- 迁移成本会明显上升

当前最合适的抽象层次不是“任意类型的分布式任务平台”，而是“能承载本项目任务生命周期的任务内核”。

## 5. 抽离目标

建议新 crate 的目标是：

- 为项目提供统一的任务领域模型
- 统一任务状态机和终态规则
- 提供任务存储接口
- 提供事件归约与快照更新能力
- 提供任务查询与投影的基础能力
- 不直接依赖 HTTP、WebSocket、Axum、文件 relay 等接入细节

一句话概括：

> 新 crate 负责“任务是什么、怎么演进、怎么存、怎么查”，不负责“消息怎么进来、文件怎么传、页面怎么展示”。

## 6. 非目标

本规划明确不把下面能力放进第一版 crate：

- 通用 worker 调度系统
- cron / 定时任务系统
- 多租户任务隔离
- 分布式锁与抢占执行
- GUI 展示组件
- 直接绑定 Axum handler
- 直接绑定 agent websocket relay
- 文件传输 chunk 流管理

这些能力后续可以对接，但不应成为抽离 crate 的前提。

## 7. 推荐抽离边界

建议把能力拆成“应该进入 crate”和“应该留在现有业务层”两类。

### 7.1 应进入 crate 的能力

- 任务 ID、父任务 ID、步骤 ID
- 任务类型与状态类型
- 业务任务 / 编排任务 / 执行步骤模型
- 任务事件模型
- 事件到快照的归约逻辑
- terminal 状态判定
- 超时 / 过期判定基础逻辑
- 任务存储 trait
- 内存任务存储实现
- JSONL 持久化适配器或其 trait
- 任务查询与投影视图基础结构

### 7.2 应留在业务层的能力

- HTTP API
- WebSocket 入站 / 出站
- agent envelope 协议
- 下载流注册与 chunk relay
- 文件路径解析
- 真实文件传输过程
- 鉴权
- 页面级 toast / UI 分组细节

## 8. 推荐的 crate 形态

第一阶段建议只新增一个 crate：

- `crates/task-core`

不建议一开始就拆成很多小 crate，以免迁移期复杂度过高。

### 8.1 `task-core` 建议职责

- 统一领域模型
- 统一状态机
- 存储接口
- 任务事件归约器
- 基础查询模型
- 可选的内存实现

### 8.2 后续如复杂度继续上升，再考虑拆分

后续如果需要，可以再拆出：

- `task-store-jsonl`
- `task-store-sqlite`
- `task-projection`
- `task-file-domain`

但这不是第一阶段必须做的。

## 9. 建议的数据模型

建议在 crate 中引入三层任务模型。

### 9.1 BusinessTask

表示外部业务视角的一笔任务。

建议字段方向：

- `business_task_id`
- `task_type`
- `status`
- `display_status`
- `title`
- `summary`
- `created_at`
- `started_at`
- `closed_at`
- `result`
- `metadata`

### 9.2 OrchestrationTask

表示系统内部编排的一笔主任务。

建议字段方向：

- `orchestration_task_id`
- `business_task_id`
- `kind`
- `status`
- `owner`
- `last_progress_at`
- `timeout_at`
- `result`
- `metadata`

### 9.3 ExecutionStep

表示具体执行步骤。

建议字段方向：

- `step_id`
- `orchestration_task_id`
- `step_kind`
- `executor`
- `status`
- `progress`
- `result`
- `error`
- `started_at`
- `completed_at`
- `metadata`

### 9.4 设计重点

这里建议使用：

- `metadata: serde_json::Value`
- `result: Option<serde_json::Value>`

作为领域扩展承载槽位。

这样第一版就不需要把文件系统特有字段硬编码进通用模型里。

## 10. 建议的事件模型

任务库不应该只暴露“最新快照”，还应该能表达“快照是如何演化出来的”。

建议统一事件模型，例如：

- `BusinessTaskCreated`
- `OrchestrationTaskCreated`
- `ExecutionStepCreated`
- `TaskStarted`
- `TaskProgressUpdated`
- `TaskCompleted`
- `TaskFailed`
- `TaskCancelled`
- `TaskTimedOut`
- `TaskClosed`

然后由 reducer 负责：

- 接收事件
- 校验状态转换是否合法
- 产出新的任务快照

## 11. 建议的存储接口

建议不要把存储写死在 crate 内部结构里，而是先抽 trait。

例如：

- `TaskRepository`
- `TaskEventRepository`
- `TaskProjectionRepository`

其中第一阶段最重要的是 `TaskRepository`。

建议支持的基本操作：

- `save_business_task`
- `save_orchestration_task`
- `save_execution_step`
- `get_business_task`
- `get_orchestration_task`
- `list_tasks`
- `append_event`
- `load_events`

### 11.1 第一版实现建议

第一版只需要：

- `MemoryTaskRepository`
- `JsonlTaskRepository` 或 `JsonlTaskHistoryAdapter`

这样就能先覆盖当前 server 的主要任务读写需求。

## 12. 建议的 crate 内部模块结构

建议结构：

```text
crates/task-core/
  src/
    lib.rs
    id.rs
    status.rs
    model.rs
    event.rs
    reducer.rs
    error.rs
    repository.rs
    memory.rs
    jsonl.rs
    projection.rs
```

### 12.1 模块职责

- `id.rs`
  - 各类任务 ID 类型
- `status.rs`
  - 状态枚举与终态判定
- `model.rs`
  - 三层任务模型
- `event.rs`
  - 任务事件定义
- `reducer.rs`
  - 事件归约与状态转换校验
- `repository.rs`
  - 存储 trait
- `memory.rs`
  - 内存实现
- `jsonl.rs`
  - JSONL 读写实现
- `projection.rs`
  - 对外列表 / 详情投影基础结构

## 13. 与现有 crate 的关系

### 13.1 `crates/common`

保留：

- agent / server 协议
- 文件操作请求与响应
- envelope / websocket 消息模型

逐步迁出：

- 任务核心领域模型
- 状态机定义

### 13.2 `crates/server`

保留：

- transport adapter
- agent 通信
- HTTP API
- websocket 事件桥接
- 文件 relay

迁移后改为：

- 调用 `task-core`
- 把 agent / HTTP 侧输入转成任务事件
- 从 `task-core` 查询任务投影再对外返回

### 13.3 `web-ui`

短期内不直接依赖新 crate，但会间接受益于：

- 更清晰的任务视图
- 更稳定的 terminal 状态
- 更明确的业务任务和内部步骤分离

## 14. 推荐迁移顺序

建议按“先抽纯规则，再迁移接入层”的顺序推进。

### Phase 1：冻结当前语义

目标：

- 梳理当前任务状态、任务类型、结果字段
- 明确哪些是任务内核概念，哪些是文件域概念

产出：

- 新 crate 的边界说明
- 初版状态模型

### Phase 2：创建 `task-core`

目标：

- 建立 crate
- 放入统一状态、模型、事件、trait
- 补单元测试

产出：

- 可独立编译的 `task-core`

### Phase 3：迁移内存任务存储

目标：

- 用 `task-core` 的 repository 替代 `server` 里零散的 `HashMap`
- 保持现有 `/api/tasks` 行为不变

产出：

- `server` 改为依赖统一 repository

### Phase 4：迁移 JSONL 历史

目标：

- 把当前 `task_history` 收敛到 `task-core`
- 保持恢复与追加语义不变

产出：

- `task-core` 内置或托管 JSONL 适配器

### Phase 5：迁移任务归约逻辑

目标：

- `seed_task`
- `store_task_status`
- `fail_task`
- `wait_for_task`

逐步改为围绕任务事件与 reducer 工作。

产出：

- `server` 中的任务逻辑明显收敛

### Phase 6：补齐业务任务 / 编排任务 / 执行步骤分层

目标：

- 解决父任务与子步骤混用问题
- 为外部端输出稳定业务视图

产出：

- 对内任务模型和对外投影视图解耦

## 15. 风险与注意事项

### 15.1 最大风险是抽象过早

如果在没有冻结边界前就大规模抽离，很容易：

- 把文件域字段错误放进通用层
- 把当前 bug 原样封装进库
- 导致 server 和库双份逻辑并存

### 15.2 第二个风险是迁移跨度过大

如果试图一次性把：

- 状态机
- 存储
- 历史恢复
- API 返回模型
- 前端视图

全部一起改，回归成本会很高。

因此应坚持：

- 小步迁移
- 每一阶段都保持可运行
- 先兼容、后收口

### 15.3 第三个风险是“库边界和协议边界混淆”

`task-core` 应该关注任务领域；
`common` 继续关注跨端通信协议。

不要把 websocket envelope 和任务领域对象混成同一层。

## 16. 建议验收标准

当下面几条满足时，可以认为“任务系统已成功抽成 crate”：

- `task-core` 可以脱离 `server` 单独编译和测试
- `server` 不再自己维护零散任务状态逻辑
- JSONL 历史恢复和追加行为不回退
- 任务终态判断统一由 crate 输出
- 业务任务与执行步骤开始具备明确分层
- 后续新增任务类型时，不需要再在 `server` 中手写大量重复样板逻辑

## 17. 结论

建议抽，而且建议尽快开始抽。

但抽离方式应当是：

- **先做任务内核**
- **保留文件域扩展在业务层**
- **避免一开始就做成过度泛化的后台任务平台**

第一阶段最推荐的落地方向是：

- 新建 `crates/task-core`
- 先承载任务模型、状态机、repository trait、memory/jsonl 实现
- 让 `server` 逐步从“自己维护任务逻辑”迁移为“调用任务库”

这样既能保持当前项目推进节奏，也能为后续搜索、同步、扫描等更多异步能力打下统一基础。
