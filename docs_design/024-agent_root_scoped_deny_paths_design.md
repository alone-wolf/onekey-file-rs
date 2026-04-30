# Agent Root Scoped Deny Paths 设计

## 1. 文档目标

本文档基于 `docs_plan/009-agent_forbidden_paths_and_access_model.md`，将 agent 侧“禁止访问路径”规划进一步细化为可落地设计。

本文档聚焦以下问题：

- 如何把 `deny_paths` 设计为某个 root 的子项
- 如何在现有 `YAML + env` 配置体系中引入新的 root 结构
- 如何在不破坏现有协议与 Web 展示的前提下落地 root 访问模式与 deny 规则
- 需要怎样的校验、运行时判定、兼容迁移与测试策略

## 2. 背景

当前 `agent` 已支持：

- 配置文件：`onekey-agent.yaml`
- 环境变量覆盖：`Env > Config File > Default`

现状特征如下：

- 运行时配置仍以 `root_dirs: Vec<PathBuf>` 为核心
- `path_guard` 仍然只做“是否位于允许 root 内”的判断
- `root_dirs` 会通过 agent 注册协议上报给 server / Web
- Web 仍然直接把 `root_dirs` 当成可浏览根目录渲染

这带来两个扩展问题：

- 无法在某个 root 下声明敏感子目录不可访问
- 无法为 root 声明只读 / 可写访问模式

随着配置文件已经可用，继续依赖扁平 env 字符串承载复杂路径策略已不再合适。更合理的方向是：

- 在配置文件中引入结构化 `roots`
- 将 `deny_paths` 挂在 root 之下
- 将 `access` 也挂在 root 之上

## 3. 设计目标

### 3.1 目标

- 引入新的 root 配置模型：`path + access + deny_paths`
- 让 `deny_paths` 明确归属于某个 root
- 保持现有 `root_dirs` / `ONEKEY_AGENT_ROOT_DIRS` 兼容
- 在 agent 本地统一收敛路径访问判定逻辑
- 为未来只读 root、root 元数据扩展和协议升级预留稳定形态

### 3.2 非目标

本设计当前不覆盖：

- 完整 ACL / RBAC 权限系统
- server 持久化下发 root 策略
- Web 侧立即展示 root readonly / deny 详情
- 运行时动态热更新 root 策略
- 用 env 表达 root 内部嵌套 deny 规则

## 4. 总体设计结论

### 4.1 推荐结论

推荐将 agent 路径访问策略升级为以 `roots` 为核心的结构化模型：

```yaml
roots:
  - path: /data
    access: read_write
    deny_paths:
      - .git
      - secrets
      - private/cache

  - path: /mnt/archive
    access: read_only
    deny_paths:
      - internal
```

核心结论如下：

1. 配置文件中，`deny_paths` 是 root 的子项
2. `access` 是 root 的属性，不是全局属性
3. env 只保留简单覆盖能力，不承载嵌套 deny 结构
4. 协议第一阶段继续只向外暴露 `root_dirs`
5. agent 内所有文件访问统一走新的路径访问判定入口

### 4.2 推荐设计原则

- **root 优先建模**：访问边界始终围绕 root 定义
- **deny 作用域收敛**：deny 只在所属 root 内生效
- **配置文件承载复杂结构**：复杂层级优先放 YAML，而不是 env
- **兼容旧配置**：保留 `root_dirs` / `ONEKEY_AGENT_ROOT_DIRS`
- **协议渐进演进**：先改 agent 本地模型，后续再按需升级协议

## 5. 配置模型设计

### 5.1 新文件配置结构

建议在 `AgentFileConfig` 中新增：

- `roots: Option<Vec<AgentRootFileConfig>>`

同时保留旧字段：

- `root_dirs: Option<Vec<PathBuf>>`

建议文件配置结构如下：

```rust
#[derive(Debug, Clone, Deserialize)]
pub struct AgentRootFileConfig {
    pub path: PathBuf,
    pub access: Option<RootAccessFileValue>,
    pub deny_paths: Option<Vec<PathBuf>>,
}
```

其中：

- `path` 必填
- `access` 可选，默认 `read_write`
- `deny_paths` 可选，默认空数组

### 5.2 运行时配置结构

建议将运行时配置从：

```rust
pub struct AgentConfig {
    pub root_dirs: Vec<PathBuf>,
}
```

逐步升级为：

```rust
pub struct AgentConfig {
    pub roots: Vec<AgentRoot>,
}
```

其中：

```rust
pub struct AgentRoot {
    pub path: PathBuf,
    pub access: RootAccess,
    pub deny_paths: Vec<PathBuf>,
}

pub enum RootAccess {
    ReadWrite,
    ReadOnly,
}
```

这里的 `deny_paths` 建议在运行时保存为：

- 已展开并规范化后的**绝对路径前缀**

这样运行时判定最直接。

### 5.3 YAML 推荐结构

建议最终 YAML 结构如下：

```yaml
server_url: ws://127.0.0.1:8080/ws/agent
agent_id: agent-local-01
display_name: Local Agent
hostname: local-devbox

roots:
  - path: /data
    access: read_write
    deny_paths:
      - .git
      - secrets
      - private/cache

  - path: /mnt/archive
    access: read_only
    deny_paths:
      - internal

heartbeat_secs: 3
reconnect_secs: 2
```

### 5.4 `access` 枚举建议

建议支持两个值：

- `read_write`
- `read_only`

对应运行时枚举：

- `RootAccess::ReadWrite`
- `RootAccess::ReadOnly`

不建议第一阶段支持更多细粒度动作位，例如：

- `allow_delete`
- `allow_upload`
- `allow_rename`

这些可留待后续能力模型成熟后再考虑。

### 5.5 `deny_paths` 写法建议

建议 `deny_paths` 采用**相对路径**，相对于所属 root。

例如：

- 对于 `path: /data`
  - `secrets` 表示 `/data/secrets`
  - `private/cache` 表示 `/data/private/cache`

这样做的优点：

- 配置更短
- 作用域清晰
- 不会重复书写 root 前缀

不建议在 `deny_paths` 中写绝对路径，避免：

- 语义混乱
- root 迁移后配置难以复用

## 6. 配置加载与兼容策略

### 6.1 配置优先级

建议继续保持总原则：

```text
Env > Config File > Default
```

但在 root 配置上，需要细化为：

1. 若未来引入 `ONEKEY_AGENT_ROOT_SPECS`，则整体覆盖 `roots`
2. 否则如果配置文件中存在 `roots`，使用 `roots`
3. 否则如果 env 中存在 `ONEKEY_AGENT_ROOT_DIRS`，按兼容模式转换
4. 否则如果配置文件中存在 `root_dirs`，按兼容模式转换
5. 否则回退到默认当前工作目录

### 6.2 兼容输入转换

旧配置：

```yaml
root_dirs:
  - /data
  - /tmp
```

或 env：

```text
ONEKEY_AGENT_ROOT_DIRS=/data,/tmp
```

都应转换为新的运行时 root 结构：

```rust
vec![
    AgentRoot {
        path: PathBuf::from("/data"),
        access: RootAccess::ReadWrite,
        deny_paths: vec![],
    },
    AgentRoot {
        path: PathBuf::from("/tmp"),
        access: RootAccess::ReadWrite,
        deny_paths: vec![],
    },
]
```

### 6.3 env 设计建议

env 第一阶段继续保留：

- `ONEKEY_AGENT_ROOT_DIRS`

未来可选新增：

- `ONEKEY_AGENT_ROOT_SPECS`

推荐格式：

```text
ONEKEY_AGENT_ROOT_SPECS=/data:rw,/mnt/archive:ro
```

它只负责：

- 覆盖 root 列表
- 覆盖 root 访问模式

它不负责表达：

- `deny_paths`

也就是说：

- 复杂 root 内策略统一走配置文件
- env 只作为简单覆盖入口

### 6.4 为什么不做 env 的嵌套 deny 表达

即使可以发明类似这样的格式：

```text
ONEKEY_AGENT_ROOT_SPECS=/data:rw[deny=.git|secrets],/mnt/archive:ro
```

也不建议采用，原因是：

- 可读性差
- 解析复杂
- shell quoting 容易出问题
- 文档和测试成本都显著上升
- 与当前已有 YAML 配置能力重复

## 7. 校验规则设计

### 7.1 root 基础校验

每个 root 需要满足：

- `path` 不能为空
- `path` 规范化后必须是绝对路径
- `roots` 列表不能为空

### 7.2 deny 路径校验

每个 `deny_path` 需要满足：

- 非空
- 不能等于 `.`
- 不能逃逸 root
- 规范化后不能与 root 本身完全相等

不允许的例子：

- `""`
- `.`
- `..`
- `../outside`

### 7.3 root 重叠校验

第一阶段建议**禁止重叠 root**。

例如以下组合应视为非法：

- `/data`
- `/data/public`

原因：

- 会引入 root 归属二义性
- 父 root deny 与子 root 规则容易冲突
- 第一阶段没有必要承担这类复杂性

如果未来确实要支持嵌套 root，再单独引入：

- 最长前缀匹配优先

### 7.4 未知字段处理

建议继续保持：

- `#[serde(deny_unknown_fields)]`

这样能避免配置拼写错误被静默忽略。

## 8. 启动期规范化设计

配置加载完成后，建议在 `AgentConfig::validate()` 中统一完成规范化。

### 8.1 root 规范化

对每个 root：

- 相对路径转绝对路径
- 清理 `.` / `..`

### 8.2 deny 路径展开

对每个 root 的每个 `deny_path`：

1. 先按相对路径解析
2. 拼接到 root 路径
3. 做规范化
4. 校验结果仍然落在该 root 内
5. 存入运行时 `AgentRoot.deny_paths`

例如：

```yaml
roots:
  - path: /data
    deny_paths:
      - secrets
      - private/cache
```

规范化后可变为：

```rust
AgentRoot {
    path: PathBuf::from("/data"),
    access: RootAccess::ReadWrite,
    deny_paths: vec![
        PathBuf::from("/data/secrets"),
        PathBuf::from("/data/private/cache"),
    ],
}
```

## 9. 路径访问判定设计

### 9.1 路径判定入口

建议将 `path_guard` 从：

- `ensure_allowed_path(raw, roots)`

升级为统一入口：

- `ensure_path_allowed(raw, policy, action)`

建议新增动作枚举：

```rust
pub enum FsAction {
    List,
    Stat,
    Download,
    Hash,
    Mkdir,
    Upload,
    Rename,
    Move,
    Delete,
    ArchiveCreate,
    Extract,
}
```

### 9.2 返回值建议

建议返回：

- 规范化后的路径
- 命中的 root 引用或其索引

例如：

```rust
pub struct ResolvedPath<'a> {
    pub path: PathBuf,
    pub root: &'a AgentRoot,
}
```

### 9.3 判定顺序

统一建议如下：

1. 规范化输入路径
2. 找到命中的 root
3. 检查是否命中该 root 的 `deny_paths`
4. 检查该 root 的 `access` 是否允许当前动作
5. 返回 `ResolvedPath`

### 9.4 root 匹配规则

由于第一阶段禁止重叠 root，因此匹配逻辑可以保持简单：

- 只要某路径 `starts_with(root.path)`，即视为命中该 root

### 9.5 deny 匹配规则

建议采用前缀匹配：

- 如果目标路径等于某 deny 前缀
- 或目标路径位于 deny 前缀之下

都应拒绝访问。

例如 deny 为：

- `/data/secrets`

那么以下都应拒绝：

- `/data/secrets`
- `/data/secrets/a.txt`

## 10. 读写操作分类

为了支持 `read_only`，建议把操作分成“读类”和“写类”。

### 10.1 读类操作

- `list`
- `stat`
- `download`
- `hash`

### 10.2 写类操作

- `mkdir`
- `upload`
- `rename`
- `move`
- `delete`
- `extract`
- `archive_create`

### 10.3 多路径操作

以下操作需分别校验多个路径：

- `move`
  - 校验源路径
  - 校验目标路径
- `rename`
  - 校验原路径
  - 校验目标路径
- `extract`
  - 校验压缩包输入路径
  - 校验目标目录

其中目标路径如果命中：

- deny
- read_only root

都必须拒绝。

## 11. 目录列举过滤设计

禁止路径不仅要在“直接访问时拒绝”，也要在“列目录时隐藏”。

例如：

- root：`/data`
- deny：`/data/secrets`

当列出 `/data` 时：

- 不应返回 `secrets`

否则用户会先看到目录，再点进去才报错，体验和信息边界都不理想。

建议在 `list_dir` 中：

1. 先解析当前目录对应的 root
2. 读取子项
3. 对每个子项判断是否命中该 root 的 deny 前缀
4. 命中的条目直接过滤

## 12. 错误语义设计

建议保持现有错误码体系，映射如下：

- root 外访问：`InvalidPath`
- 命中 deny：`InvalidPath`
- 在 `read_only` root 上执行写操作：`PermissionDenied`

推荐错误消息尽量通用，避免暴露过多敏感路径细节。

例如：

- `path is outside allowed roots`
- `path is not accessible`
- `write is not allowed for this root`

## 13. 协议与 Web 兼容设计

### 13.1 第一阶段保持不变

当前阶段不建议立刻修改 agent 注册协议。

继续保留：

- `AgentRegisterPayload.root_dirs`
- `AgentNode.root_dirs`

这些字段可由新的 `roots` 运行时结构派生得到：

- `root_dirs = roots.iter().map(|root| root.path.clone())`

### 13.2 为什么第一阶段不透出 deny 信息

原因如下：

- deny 是 root 内部的访问例外，不应直接作为根目录元数据暴露
- Web 当前只依赖根目录列表即可正常浏览
- 第一阶段先完成 agent 本地安全边界更重要

### 13.3 未来协议升级方向

未来如果 Web 需要感知 readonly root，可单独升级为：

```rust
pub struct AgentRootDescriptor {
    pub path: String,
    pub readonly: bool,
    pub label: Option<String>,
    pub alias: Option<String>,
}
```

但这一步不应阻塞 forbidden path 的第一阶段落地。

## 14. 代码改造建议

### 14.1 `crates/agent/src/config.rs`

建议调整点：

- 新增 `AgentRootFileConfig`
- 新增 `RootAccess`
- `AgentFileConfig` 增加 `roots`
- `AgentConfig` 运行时增加 `roots`
- 保留兼容输入 `root_dirs`
- `validate()` 中完成：
  - 新旧字段收敛
  - 路径规范化
  - deny 展开
  - root 重叠校验

### 14.2 `crates/agent/src/path_guard.rs`

建议调整点：

- 新增 `FsAction`
- 新增 `ResolvedPath`
- 新增统一入口 `ensure_path_allowed`
- 抽出：
  - root 匹配
  - deny 匹配
  - readonly 判定

### 14.3 `crates/agent/src/fs_ops.rs`

建议调整点：

- 单路径操作统一接入 `ensure_path_allowed`
- 双路径操作分别校验
- `list_dir` 增加 deny 子项过滤

### 14.4 `crates/agent/src/archive.rs`

建议调整点：

- `archive_create`
- `extract`

统一切换到新判定模型，避免 archive 成为绕过入口。

### 14.5 `crates/agent/src/runtime.rs`

建议调整点：

- 上传 / 下载入口改用新判定接口
- 异步任务入口（如 hash、archive）统一使用新 policy

## 15. 迁移策略

建议采用渐进迁移。

### 15.1 阶段一：引入新模型并保持兼容

- 运行时 `AgentConfig` 支持 `roots`
- `root_dirs` 作为兼容输入继续保留
- agent 注册仍只上报 `root_dirs`
- Web / server 无需改动

### 15.2 阶段二：文档切换主推荐写法

- `README.md`
- `onekey-agent.example.yaml`

逐步把示例从：

- `root_dirs`

切换到：

- `roots`

### 15.3 阶段三：视需要增加 env root specs

若后续确实需要 env 覆盖 root 访问模式，再引入：

- `ONEKEY_AGENT_ROOT_SPECS`

但它不负责承载：

- `deny_paths`

## 16. 测试设计

建议至少覆盖以下测试。

### 16.1 配置加载测试

- 仅旧 `root_dirs`
- 仅新 `roots`
- `roots[*].access` 缺省时默认 `read_write`
- `roots[*].deny_paths` 缺省时默认空
- 非法 deny 相对路径被拒绝
- 重叠 roots 被拒绝

### 16.2 路径判定测试

- root 内普通路径允许
- root 外路径拒绝
- 命中 deny 拒绝
- deny 子路径拒绝
- `read_only` root 上读操作允许
- `read_only` root 上写操作拒绝

### 16.3 目录列举测试

- deny 目录在父目录列表中被隐藏
- deny 文件在父目录列表中被隐藏
- 非 deny 项保留

### 16.4 回归测试

- 上传不能绕过 deny
- 下载不能绕过 deny
- archive 创建 / 解压不能绕过 deny
- move / rename 目标路径受 deny 与 readonly 约束

## 17. 风险与注意事项

### 17.1 符号链接

当前路径匹配主要基于规范化后的路径前缀。

如果未来需要更强的安全边界，需要额外评估：

- symlink 是否能把访问带出 root
- symlink 是否能绕入 deny 区

本设计第一阶段默认沿用当前路径规范化策略，不单独扩展 symlink 安全模型。

### 17.2 平台差异

不同平台：

- 大小写敏感性不同
- 路径前缀语义不同

第一阶段建议继续沿用本地文件系统语义，不额外做人为大小写折叠。

## 18. 推荐落地顺序

建议按以下顺序实施：

1. 在 `config.rs` 中引入 `roots` 新结构
2. 保留 `root_dirs` 兼容输入
3. 在 root 上增加 `access` 和 `deny_paths`
4. 重构 `path_guard` 为统一访问判定入口
5. 改造 `fs_ops.rs`、`archive.rs`、`runtime.rs`
6. 为 `list_dir` 增加 deny 子项过滤
7. 补齐测试
8. 更新 `README.md` 和示例配置

## 19. 设计结论

本设计的最终结论如下：

- `deny_paths` 应作为 root 的子项
- `access` 应作为 root 的属性
- 配置文件负责承载完整路径策略
- env 只负责简单覆盖，不承载嵌套 deny 结构
- 第一阶段优先收敛 agent 本地访问边界，不急于升级协议

这条路径与当前项目的配置演进方向最一致，也最利于后续继续扩展 root 元数据与更完整的资源模型。
