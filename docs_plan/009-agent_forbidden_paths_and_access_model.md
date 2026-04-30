# Agent 禁止路径与访问权限模型规划

本文件用于规划 agent 侧“禁止访问路径（forbidden / deny paths）”能力，并为后续“只读根目录（readonly roots）”能力预留统一的访问控制模型。

当前 `agent` 已支持“配置文件 + env 覆盖”的配置加载方式，因此本规划的核心结论是：

- 在**配置文件层**，应把 `deny_paths` 作为某个 root 的子项
- 在**env 层**，不建议用复杂扁平字符串去承载嵌套 deny 规则

## 背景

当前 agent 的路径控制模型仍然比较简单：

- 通过 `root_dirs` / `ONEKEY_AGENT_ROOT_DIRS` 配置一个或多个允许暴露的根目录
- agent 只要发现目标路径位于这些根目录之下，就允许访问
- 否则拒绝访问

这个模型足够支撑最早期的文件浏览与基础操作，但有两个明显缺口：

- 无法在一个已暴露的 root 下进一步标记某些敏感子路径为不可访问
- 无法为不同 root 标记只读 / 可写等访问模式

一个典型需求是：

- agent 暴露 `/data`
- `/data` 允许读写
- 但 `/data/.git`、`/data/secrets`、`/data/private/cache` 不允许访问

同时，系统未来还希望支持：

- 某些 root 可读写
- 某些 root 只读

因此需要从“只有 allow roots”演进为“root access + root-scoped deny paths”的统一模型。

## 当前实现现状

当前代码中：

- `root_dirs` 仍是 `Vec<PathBuf>`
- `path_guard` 只做“是否位于 root 内”的判断
- agent 注册时会把 `root_dirs` 上报给 server / Web
- Web 端直接把 `root_dirs` 当成可浏览的根目录渲染

这意味着：

- `root_dirs` 当前是“暴露根目录列表”
- 它不是通用权限规则列表
- 它同时承担了：
  - agent 本地访问校验输入
  - server / Web 侧根目录展示数据

因此，不适合继续往 `ONEKEY_AGENT_ROOT_DIRS` 这种扁平字段里塞复杂权限语义。

## 目标

本规划希望解决以下问题：

- 支持在某个 root 之下配置禁止访问的子路径
- 为后续只读 root 预留稳定的数据结构
- 尽量减少对现有协议、Web 展示和联调方式的破坏
- 让 agent 本地校验逻辑保持简单、可测试、可扩展

## 非目标

本规划当前不打算一次性解决以下问题：

- 不引入完整 ACL / RBAC 权限系统
- 不在当前阶段把 root / deny 规则做成 server 持久化配置中心
- 不立即把 Web 路径体系切到虚拟资源池模型
- 不在当前阶段支持“按用户 / 角色 / token”维度做细粒度授权

当前阶段仍然是：

- agent 从本地配置文件和 env 读取访问策略
- server 只消费 agent 暴露出的根目录信息
- Web 只消费 agent 暴露出来的可见 root 信息

## 设计方向对比

要实现 forbidden path，大致有三种方向。

### 方案 A：把 deny 混进 `ONEKEY_AGENT_ROOT_DIRS`

例如：

```text
ONEKEY_AGENT_ROOT_DIRS=/data:rw,/mnt/archive:ro,/data/secrets:deny
```

或者：

```text
ONEKEY_AGENT_ROOT_DIRS=allow:/data,deny:/data/secrets
```

#### 优点

- 所有规则都写在一个 env 中

#### 缺点

- 把“可暴露 root”和“例外规则”混成一层，语义不清晰
- 当前 `root_dirs` 已被 server / Web 当成根目录列表使用，混入 deny 会污染展示层
- 配置解析脆弱，兼容老格式麻烦
- 后续继续扩展 `label`、`alias`、`readonly` 会越来越难

### 方案 B：root 与 deny 作为两个平级字段

例如：

```yaml
root_dirs:
  - /data
  - /mnt/archive

deny_paths:
  - /data/.git
  - /data/secrets
```

#### 优点

- 比方案 A 清晰
- 与当前实现接近

#### 缺点

- `deny_paths` 的归属关系不清晰
- 大量绝对路径重复，配置冗长
- 容易出现“deny 到底属于哪个 root”的理解歧义
- 若将来 root 很多，维护体验一般

### 方案 C：在配置文件中把 `deny_paths` 作为 root 子项

例如：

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

#### 优点

- `deny_paths` 的作用域非常清晰，就是“该 root 下的例外禁区”
- 不需要反复写完整绝对路径
- 配置文件层级天然适合这种嵌套语义
- 后续扩展 `label`、`alias`、`visible` 等字段都很顺畅
- 便于未来把 root 演进成更完整的资源描述对象

#### 缺点

- env 不适合直接镜像这套复杂结构
- 需要把运行时模型从 `Vec<PathBuf>` 升级为结构体

## 最终建议

建议采用方案 C 作为主方案：

- **配置文件中**，把 `deny_paths` 作为 root 子项
- **env 中**，只保留简单覆盖能力，不承载嵌套 deny 结构
- `readonly` / `read_write` 挂在 root 上，而不是挂在 deny 规则上

一句话概括：

- `root` 定义“大范围可访问边界”
- `access` 定义“这个 root 是只读还是可写”
- `deny_paths` 定义“该 root 内部的例外禁区”

## 推荐配置模型

建议配置文件逐步演进到如下结构。

### 配置文件写法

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

### 字段语义

每个 root 建议支持：

- `path`
- `access`
- `deny_paths`

后续如有需要可继续扩展：

- `label`
- `alias`
- `visible`

### `access` 建议枚举

- `read_write`
- `read_only`

### `deny_paths` 建议约束

- 采用**相对路径**
- 相对于该 root 的 `path`
- 不允许为空
- 不允许为 `.`
- 不允许包含会逃逸 root 的 `..`

例如：

- 合法：`secrets`
- 合法：`private/cache`
- 不推荐：`/data/secrets`
- 非法：`../outside`

## env 设计建议

既然现在已经支持配置文件，就不应再让 env 承担复杂结构配置的主通道。

建议策略如下：

### 1. 配置文件承载完整路径策略

复杂路径配置放在：

- `roots`
- `access`
- `deny_paths`

### 2. env 只保留简单覆盖能力

继续兼容：

- `ONEKEY_AGENT_ROOT_DIRS`

未来可选新增：

- `ONEKEY_AGENT_ROOT_SPECS`

推荐格式：

```text
ONEKEY_AGENT_ROOT_SPECS=/data:rw,/mnt/archive:ro
```

它的职责应当仅限于：

- 快速覆盖 root 列表
- 快速覆盖 root 访问模式

它**不负责**表达：

- root 内嵌 `deny_paths`

也就是说：

- 想要复杂路径规则时，用配置文件
- 想要临时覆盖 root 和 readonly 时，用 env

### 3. 覆盖优先级建议

建议长期采用如下优先级：

- `ONEKEY_AGENT_ROOT_SPECS`
- 配置文件中的 `roots`
- `ONEKEY_AGENT_ROOT_DIRS` / 配置文件中的 `root_dirs` 兼容字段
- 默认当前工作目录

如果实现上希望更平滑，也可以先保留：

- `ONEKEY_AGENT_ROOT_DIRS` 整体覆盖旧 `root_dirs`
- `roots` 作为新配置字段
- 暂不立即引入 `ONEKEY_AGENT_ROOT_SPECS`

## 推荐运行时模型

建议在 agent 内部形成如下模型。

### 1. Root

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

其中：

- `path` 是 root 自身的绝对路径
- `deny_paths` 建议在加载配置时就转换成**相对于 root 的规范化相对路径**，或直接转换成**绝对路径前缀**

### 2. 统一策略对象

```rust
pub struct PathAccessPolicy {
    pub roots: Vec<AgentRoot>,
}
```

这样后续不管是：

- 文件浏览
- 文件写入
- 上传下载
- 压缩解压
- 哈希任务

都走同一套判定入口。

## 启动期规范化建议

建议在配置加载完成后，立即做如下预处理：

### 1. 规范化 root 路径

- 相对路径转绝对路径
- 清理 `.` / `..`

### 2. 规范化 deny 子路径

对每个 root 的每个 `deny_path`：

- 先按“相对 root 的子路径”解析
- 校验不能为空、不能逃逸 root
- 再转成可快速匹配的规范化形式

可以选择两种内部表示：

- 保留相对路径，运行时每次 `root.path.join(relative)`
- 启动期直接转换成绝对路径前缀

更推荐第二种：

- 启动期完成展开
- 运行时匹配更简单

## 判定顺序建议

建议所有路径访问统一走如下顺序：

### 1. 路径规范化

- 将输入路径转为绝对路径
- 清理 `.` / `..`

### 2. 命中 root

- 找到匹配该路径的 root
- 若没有匹配 root，则拒绝访问

### 3. root 选择规则

第一版建议：

- **禁止重叠 root**

例如不允许同时配置：

- `/data`
- `/data/public`

这样可以显著降低规则冲突和实现复杂度。

如果未来确实要支持嵌套 root，再引入：

- 最长前缀匹配优先

但当前阶段建议先不开放。

### 4. 检查命中 root 的 deny 规则

- 如果目标路径命中该 root 的任一 deny 前缀，则拒绝访问
- deny 优先级高于 allow

### 5. 检查 root 访问模式

- 如果操作是写类操作，且该 root 为 `read_only`，则拒绝访问
- 如果操作是读类操作，则允许继续

### 6. 返回规范化结果

- 返回最终规范化后的绝对路径
- 返回命中的 root 信息，供上层决定是否允许写操作

## 操作分类建议

为了给只读 root 预留一致行为，建议把文件操作分成“读类”和“写类”。

### 读类操作

- `list`
- `stat`
- `download`
- `hash`

### 写类操作

- `mkdir`
- `upload`
- `rename`
- `move`
- `delete`
- `extract`
- `archive_create`

注意：

- `move` 同时涉及源路径和目标路径
- `extract` 同时涉及输入路径和目标目录
- 某些操作需要分别校验多个路径

## 目录列举时的隐藏策略

禁止路径不仅要在“直接访问时拒绝”，还应在“列父目录时隐藏”。

例如：

- root 为 `/data`
- `deny_paths` 包含 `secrets`

当用户列 `/data` 时：

- 不应把 `secrets` 返回给前端

否则会出现：

- 用户看见目录
- 点击后才发现没有权限

这会造成糟糕体验，也会暴露不该暴露的目录名。

因此建议：

- `list_dir` 在读取子项后，对每个 entry 按“所属 root 的 deny 规则”过滤
- 命中 deny 的条目直接过滤掉

这样目录浏览结果与直接访问校验保持一致。

## 错误语义建议

当前阶段建议继续复用现有错误风格，不必过早细分。

推荐策略：

- root 外访问：`InvalidPath`
- 命中 deny：`InvalidPath`
- 只读 root 上执行写操作：`PermissionDenied`

这样区分的好处是：

- “路径超出暴露范围”和“写权限不足”语义不同
- Web 未来更容易做更明确的提示

## 协议与 Web 兼容建议

当前阶段不建议立刻改 agent 注册协议。

### 近期保持不变

继续保留：

- `AgentRegisterPayload.root_dirs`
- `AgentNode.root_dirs`

原因：

- 目前 Web 直接用 `root_dirs` 作为可见根目录
- forbidden path 只是 root 内部的访问例外，不应该进入展示层
- 即使 root 将来支持 `read_only`，也可以后续再单独升级协议

### 中期再升级

当只读 root 真正需要透出给 Web 时，再考虑把：

- `root_dirs: Vec<String>`

升级为更结构化的：

- `roots: Vec<AgentRootDescriptor>`

建议字段可包括：

- `path`
- `readonly`
- `label`
- `alias`

但这一步应作为单独协议升级处理，不与 forbidden path 第一阶段绑定。

## 代码结构调整建议

建议按以下方向演进。

### 1. `config.rs`

当前：

- `root_dirs: Vec<PathBuf>`

建议逐步改为：

```rust
pub struct AgentConfig {
    pub roots: Vec<AgentRoot>,
}
```

配置文件层建议增加：

- `roots`

并把旧字段：

- `root_dirs`

视为兼容输入。

### 2. `path_guard.rs`

建议从：

- `ensure_allowed_path(raw, roots)`

演进为：

- `ensure_path_allowed(raw, policy, action)`

示意：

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

返回结果可以包含：

- 规范化后的路径
- 命中的 root
- 是否只读

### 3. `fs_ops.rs`

建议改造为：

- 所有单路径操作根据 action 调用统一校验入口
- 所有双路径操作分别校验源路径和目标路径
- `list_dir` 对返回 entries 做 deny 过滤

### 4. `archive.rs`

压缩 / 解压会涉及多个路径，建议统一接入新判定模型，避免只改 `fs_ops.rs` 而漏掉归档能力。

### 5. `runtime.rs`

上传 / 下载入口当前也有直接调用路径校验，后续应一并切换到新接口，避免出现：

- 文件操作受 deny 限制
- 但上传 / 下载还能绕过

## 推荐实施阶段

建议拆成两个主阶段。

### 阶段一：Root-Scoped Deny Paths

目标：

- 在不破坏现有协议的前提下支持“root 下的禁止子路径”

落地内容：

- 配置文件新增 `roots`
- `roots[*]` 支持：
  - `path`
  - `access`
  - `deny_paths`
- `AgentConfig` 引入新的 root 结构
- `path_guard` 增加 root-scoped deny 判断
- `list_dir` 过滤 deny 子项
- `fs_ops.rs`、`archive.rs`、`runtime.rs` 统一接入
- 增加单元测试与回归测试
- 更新 `README.md`

这一阶段不做：

- agent 注册协议升级
- Web root 展示结构升级
- env 中镜像完整嵌套 deny 配置

### 阶段二：Env Root Specs 与协议增强

目标：

- 为 env 覆盖和 Web 展示提供更完整的 root 描述能力

落地内容：

- 视需要新增 `ONEKEY_AGENT_ROOT_SPECS`
- 支持用 env 覆盖 root 路径和访问模式
- 需要时再把 root 权限信息透出到协议与 Web

这一阶段仍不建议：

- 用 env 承载 root 内部的嵌套 `deny_paths`

## 测试规划

建议至少覆盖以下场景。

### 1. 配置解析

- 只配置旧 `root_dirs`
- 只配置新 `roots`
- `roots[*].deny_paths` 为空
- `deny_paths` 包含多级相对路径
- `deny_paths` 包含非法 `..`
- 重叠 root 被拒绝

### 2. 基础路径判断

- root 内普通路径允许
- root 外路径拒绝
- root 内 deny path 拒绝
- deny path 的子路径拒绝
- 不同 root 的 deny 规则互不影响

### 3. 目录列举

- 列父目录时隐藏 deny 子项
- 非 deny 子项正常保留
- deny 文件和 deny 目录都能正确过滤

### 4. 双路径操作

- `move` 源路径命中 deny 时拒绝
- `move` 目标路径命中 deny 时拒绝
- `rename` 目标路径落入 deny 时拒绝
- `extract` 目标目录命中 deny 时拒绝

### 5. 只读场景

- `read_only` root 下 `list/stat/hash/download` 允许
- `read_only` root 下 `mkdir/upload/rename/move/delete` 拒绝

## 兼容性与迁移建议

建议遵循以下原则：

- 不破坏现有 `root_dirs` / `ONEKEY_AGENT_ROOT_DIRS`
- 新增 `roots` 作为主配置模型
- 旧字段作为兼容输入逐步保留
- Web 与 server 在第一阶段无需感知 deny 规则

这样可以做到：

- 本地 agent 先独立增强
- 协议层和前端层后续按需跟进

## 风险与注意点

### 1. 符号链接

当前实现主要基于路径前缀判断。

如果未来需要更强的安全边界，需要额外评估：

- 符号链接是否会把访问引导到 root 外或 deny 区

当前阶段建议至少明确：

- forbidden path 规划默认沿用当前路径规范化策略
- 如后续引入更强安全要求，再单独补充 symlink 安全策略

### 2. 大小写敏感性

不同平台对路径大小写的处理不同。

当前阶段建议：

- 继续沿用平台本地路径语义
- 不额外做人为大小写折叠

### 3. 错误消息泄露

如果希望尽量减少敏感路径暴露，可考虑：

- 对 deny 命中的错误消息使用通用文案
- 避免在报错中直接回显敏感路径详情

## 建议结论

最终建议如下：

- 不要把 deny 混进 `ONEKEY_AGENT_ROOT_DIRS`
- 不要优先走全局平级 `deny_paths` 设计
- 应把 `deny_paths` 作为 **root 的子项**
- 只读能力挂在 root 上，而不是挂在 deny 规则上
- 配置文件承载完整路径策略
- env 只承载简单覆盖能力

这条路线的优点是：

- 语义最清晰
- 配置文件可读性最好
- 与现有协议 / Web 展示冲突最小
- 后续扩展 root 元数据和资源池模型都更顺畅

## 推荐后续执行顺序

建议按以下顺序实施：

1. 在 `config.rs` 中引入 `roots` 新配置结构
2. 保留 `root_dirs` 作为兼容输入
3. 在 root 结构上增加 `access` 和 `deny_paths`
4. 重构 `path_guard` 为统一访问判定入口
5. 补齐 `fs_ops.rs`、`archive.rs`、`runtime.rs` 的 deny / readonly 校验
6. 为 `list_dir` 增加 deny 子项过滤
7. 增加测试与 `README.md` 文档
8. 再视需要推进 `ONEKEY_AGENT_ROOT_SPECS` 和协议升级
