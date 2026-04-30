# Agent 配置文件 + Env 双源配置设计

## 1. 文档目标

本文档基于 `docs_plan/016-agent_config_file_env_migration.md`，将 `agent` 配置从“纯 env”演进到“配置文件 + env”模式的规划进一步细化为可落地设计。

本文档聚焦以下问题：

- `agent` 配置源如何从单一 env 扩展为 `YAML + env`
- 配置加载优先级、默认值、校验和错误处理如何统一
- 如何在不破坏现有部署的前提下引入配置文件能力
- 需要怎样的配置模型、启动行为、测试策略和迁移路径

## 2. 背景

当前 `agent` 配置入口位于：

- `crates/agent/src/config.rs`
- `crates/agent/src/main.rs`

现状特征如下：

- `AgentConfig::from_env()` 直接从环境变量构造运行时配置
- 多数字段不存在时会回退到硬编码默认值
- 部分非法值会静默退回默认值，而不是显式失败
- 不存在配置文件层，也没有统一的配置解析与校验管线

这种方式在早期开发阶段简单有效，但随着 `agent` 配置项增加，会出现以下问题：

- 配置可读性差，难以复用和审计
- 稳定配置与敏感配置全部混在 env 中
- 默认值、文档、校验规则容易分散
- 后续若增加 root 访问模式、只读策略、禁止路径等配置，单靠 env 会越来越难维护

## 3. 设计目标

### 3.1 目标

- 为 `agent` 引入结构化 `YAML` 配置文件
- 保持当前纯 env 启动方式兼容
- 明确统一优先级：`Env > Config File > Default`
- 将配置加载、覆盖、校验、报错收敛到单一入口
- 为后续扩展更多 agent 配置项预留一致的设计模式

### 3.2 非目标

本设计当前不覆盖：

- `server` 侧配置文件改造
- 远程配置中心、集中配置下发、热更新
- 复杂 CLI 参数体系
- 运行中动态重载配置

## 4. 总体设计结论

### 4.1 推荐结论

推荐将 `agent` 配置体系收敛为三层模型：

1. 代码默认值层
2. 本地 `YAML` 配置文件层
3. 环境变量覆盖层

最终运行时配置由三层合并得到，优先级固定为：

```text
Env > Config File > Default
```

### 4.2 推荐设计原则

- **单一入口**：所有配置都通过 `AgentConfig::load()` 生成
- **逐字段覆盖**：env 仅覆盖对应字段，不做整块替换
- **显式错误**：非法配置在启动阶段报错并退出
- **兼容旧模式**：没有配置文件时仍支持纯 env 启动
- **敏感项优先 env**：如 `agent_token` 建议继续通过 env 注入

## 5. 配置源设计

### 5.1 配置文件格式

推荐使用 `YAML`。

原因：

- 适合表达结构化配置
- 运维和部署场景下接受度高
- `serde` + `serde_yaml` 集成成本低
- 后续若扩展为更复杂的 root 配置，也能自然表达嵌套结构

### 5.2 默认文件名

推荐默认文件名：

- `onekey-agent.yaml`

### 5.3 显式路径环境变量

推荐新增环境变量：

- `ONEKEY_AGENT_CONFIG_PATH`

用途：

- 显式指定配置文件路径
- 支持生产部署把配置文件放到固定目录
- 与当前不引入 CLI 参数的目标保持一致

### 5.4 文件发现策略

推荐采用以下发现顺序：

1. 若设置 `ONEKEY_AGENT_CONFIG_PATH`
   - 按该路径尝试加载
   - 文件不存在则启动失败
   - 文件内容非法则启动失败
2. 若未设置 `ONEKEY_AGENT_CONFIG_PATH`
   - 检查当前工作目录下是否存在 `onekey-agent.yaml`
   - 若存在则加载
   - 若不存在则跳过配置文件层，继续使用 `env + default`

这样可以同时满足：

- 本地开发零参数可用
- 生产环境可显式指定路径
- 旧部署不需要立即迁移

## 6. 配置模型设计

### 6.1 分层模型

建议拆分为三类结构：

#### 运行时配置：`AgentConfig`

`AgentConfig` 是最终运行时结构，供 `AgentRuntime` 直接使用。

特点：

- 所有字段都已补齐
- 已完成默认值合并
- 已完成 env 覆盖
- 已完成统一校验

#### 文件配置：`AgentFileConfig`

`AgentFileConfig` 面向 `YAML` 反序列化。

特点：

- 字段以 `Option<T>` 为主
- 仅表示“文件中声明了什么”
- 不负责最终默认值和运行时派生字段

#### 错误模型：`AgentConfigError`

用于承载配置阶段所有错误，包括：

- 配置文件路径不存在
- 文件读取失败
- `YAML` 解析失败
- env 值非法
- 字段校验失败

### 6.2 推荐字段

配置文件与 env 建议支持以下字段：

| 配置字段 | Env | 类型 | 说明 |
| --- | --- | --- | --- |
| `server_url` | `ONEKEY_AGENT_SERVER_URL` | `String` | `agent` 连接 `server` 的 WebSocket 地址 |
| `agent_id` | `ONEKEY_AGENT_ID` | `String` | agent 稳定唯一标识 |
| `agent_token` | `ONEKEY_AGENT_TOKEN` | `Option<String>` | agent 静态 token |
| `display_name` | `ONEKEY_AGENT_DISPLAY_NAME` | `String` | 可读显示名 |
| `hostname` | `ONEKEY_AGENT_HOSTNAME` | `String` | 上报给 server 的主机名 |
| `root_dirs` | `ONEKEY_AGENT_ROOT_DIRS` | `Vec<PathBuf>` | 可访问根目录列表 |
| `heartbeat_secs` | `ONEKEY_AGENT_HEARTBEAT_SECS` | `u64` | 心跳间隔秒数 |
| `reconnect_secs` | `ONEKEY_AGENT_RECONNECT_SECS` | `u64` | 重连退避秒数 |

以下字段继续保持运行时派生，不放入配置文件：

- `os`
- `arch`
- `version`

### 6.3 推荐 YAML 结构

第一阶段建议保持扁平结构，不要过早嵌套，以降低改造复杂度：

```yaml
server_url: ws://127.0.0.1:8080/ws/agent
agent_id: agent-dev-001
display_name: Local Agent
hostname: devbox
root_dirs:
  - /data
  - /tmp
heartbeat_secs: 3
reconnect_secs: 2
```

可选敏感项：

```yaml
agent_token: example-token
```

但推荐优先通过 env 注入：

```bash
ONEKEY_AGENT_TOKEN=example-token cargo run -p onekey-files-agent
```

### 6.4 为什么第一阶段不做嵌套结构

虽然从长期看，以下结构更具扩展性：

```yaml
connection:
  server_url: ...
timing:
  heartbeat_secs: 3
  reconnect_secs: 2
roots:
  - /data
```

但当前第一阶段更适合保持与现有 env 一一对应，原因是：

- 迁移成本更低
- 字段映射更直接
- 测试和文档更简单
- 后续若需要嵌套，仍可在兼容基础上演进

## 7. 默认值设计

建议默认值与当前行为尽量保持一致：

| 字段 | 默认值 |
| --- | --- |
| `server_url` | `ws://127.0.0.1:8080/ws/agent` |
| `agent_id` | `agent-dev-001` |
| `agent_token` | `None` |
| `display_name` | `Local Agent` |
| `hostname` | 当前实现继续沿用现有默认策略 |
| `root_dirs` | 当前工作目录 |
| `heartbeat_secs` | `3` |
| `reconnect_secs` | `2` |

### 7.1 `hostname` 默认值

当前实现中 `hostname` 默认回退为 `env::consts::OS`，这不是严格意义上的主机名，但它已经形成现有行为。

本设计建议：

- 第一阶段保持现状，避免引入额外非预期变化
- 后续若要修正为真实主机名，再单独立项

### 7.2 `root_dirs` 默认值

若文件与 env 都未配置 `root_dirs`，应继续回退为当前工作目录。

原因：

- 保持本地开发体验不退化
- 与当前零配置启动模式兼容

## 8. 加载与合并流程

### 8.1 推荐入口

建议将当前：

- `AgentConfig::from_env() -> Self`

重构为：

- `AgentConfig::load() -> Result<Self, AgentConfigError>`

### 8.2 推荐内部流程

建议内部加载顺序如下：

1. `AgentConfig::defaults()`
2. 定位配置文件路径
3. 若存在配置文件，解析为 `AgentFileConfig`
4. 将 `AgentFileConfig` 合并到默认配置
5. 应用 env 覆盖
6. 执行统一校验
7. 派生运行时字段并返回最终 `AgentConfig`

### 8.3 推荐伪代码

```rust
pub fn load() -> Result<Self, AgentConfigError> {
    let mut config = Self::defaults();

    if let Some(path) = discover_config_path()? {
        let file_config = AgentFileConfig::load_from_path(&path)?;
        config.apply_file_config(file_config);
    }

    config.apply_env_overrides()?;
    config.validate()?;
    Ok(config)
}
```

## 9. 字段级覆盖规则

### 9.1 基本原则

env 只覆盖对应字段，不对整份文件做替换。

### 9.2 逐字段规则

#### 标量字符串字段

适用字段：

- `server_url`
- `agent_id`
- `display_name`
- `hostname`

规则：

- env 存在且非空时，覆盖文件值
- env 缺失时，保留文件值
- 文件缺失时，使用默认值

#### `agent_token`

规则：

- env 非空时覆盖文件值
- env 为空字符串时按“未设置”处理
- 文件中允许配置，但文档层推荐优先使用 env

#### `root_dirs`

规则：

- `ONEKEY_AGENT_ROOT_DIRS` 若存在，则整体覆盖文件中的 `root_dirs`
- env 格式继续沿用现有逗号分隔语义
- 文件中的 `root_dirs` 使用 `YAML` 数组表示
- 最终结果应执行路径规范化

#### `heartbeat_secs` / `reconnect_secs`

规则：

- env 若存在，则解析后覆盖文件值
- env 非法时应报错，而不是静默回退默认值
- 文件字段非法时也应报错

## 10. 校验规则设计

### 10.1 校验时机

所有配置源合并完成后统一校验。

这样可以避免：

- 文件层刚好缺失但 env 会补上时过早报错
- 默认值尚未应用时误判字段缺失

### 10.2 建议校验项

#### `server_url`

- 不允许空字符串
- 至少应能解析为合法 URL 字符串
- 第一阶段不强制限制必须为 `ws://` 或 `wss://`，但建议保留清晰错误

#### `agent_id`

- 不允许空字符串
- 建议去除首尾空白后再校验

#### `display_name`

- 不允许全空白

#### `hostname`

- 不允许全空白

#### `root_dirs`

- 最终列表不能为空
- 每个路径都应进行 `normalize_path_lossy(...)`
- 去除空项

#### `heartbeat_secs`

- 必须大于 `0`

#### `reconnect_secs`

- 必须大于 `0`

### 10.3 文件存在但字段非法时的策略

推荐直接启动失败，不做静默忽略。

原因：

- 配置文件是显式声明，出现非法值更可能是用户配置错误
- 静默兜底会掩盖问题，排障困难

## 11. 错误模型设计

### 11.1 推荐错误类型

建议新增：

```rust
pub enum AgentConfigError {
    ConfigPathNotFound(PathBuf),
    ConfigReadFailed { path: PathBuf, message: String },
    ConfigParseFailed { path: PathBuf, message: String },
    InvalidEnv { key: &'static str, value: String, message: String },
    InvalidField { field: &'static str, message: String },
}
```

最终命名可以按项目风格微调，但建议至少区分：

- 文件不存在
- 文件读取失败
- 文件格式解析失败
- env 值非法
- 字段最终校验失败

### 11.2 错误输出原则

- 错误信息必须能指出来源
- 尽量带上字段名或 env 名
- 文件问题尽量带上路径

例如：

- `failed to read agent config file '/etc/onekey/agent.yaml': permission denied`
- `invalid env ONEKEY_AGENT_HEARTBEAT_SECS='abc': expected positive integer`
- `invalid agent config field 'root_dirs': cannot be empty`

## 12. 启动行为设计

### 12.1 `main.rs` 行为

`crates/agent/src/main.rs` 应改为显式处理配置加载错误：

1. 调用 `AgentConfig::load()`
2. 若成功，继续初始化 `AgentRuntime`
3. 若失败，输出错误并终止进程

### 12.2 为什么不继续静默回退

当前静默回退虽然“容错”更高，但长期会带来三个问题：

- 用户以为配置生效，实际没有生效
- 日志中难以定位根因
- 一旦配置项增加，错误更难排查

因此推荐将“非法值”与“缺失值”分开处理：

- 缺失值：可以由文件 / env / 默认值补齐
- 非法值：启动失败

## 13. 兼容性与迁移设计

### 13.1 兼容旧 env 名称

继续保留：

- `ONEKEY_AGENT_SERVER_URL`
- `ONEKEY_AGENT_ID`
- `ONEKEY_AGENT_TOKEN`
- `ONEKEY_AGENT_DISPLAY_NAME`
- `ONEKEY_AGENT_HOSTNAME`
- `ONEKEY_AGENT_ROOT_DIRS`
- `ONEKEY_AGENT_HEARTBEAT_SECS`
- `ONEKEY_AGENT_RECONNECT_SECS`

新增：

- `ONEKEY_AGENT_CONFIG_PATH`

### 13.2 兼容旧启动方式

若用户完全不提供配置文件，则行为应尽量等价于当前模式：

- 纯 env 启动仍然可用
- 全缺省启动仍然可用

### 13.3 推荐迁移路径

建议迁移方式如下：

1. 先把稳定字段迁到 `onekey-agent.yaml`
2. 保留 `agent_token` 通过 env 注入
3. 若某次部署需临时覆盖字段，再通过 env 覆盖文件值

示例：

```yaml
server_url: ws://10.0.0.2:8080/ws/agent
agent_id: office-pc
display_name: Office PC
hostname: office-pc
root_dirs:
  - /data
heartbeat_secs: 3
reconnect_secs: 2
```

```bash
ONEKEY_AGENT_TOKEN=secret-token \
ONEKEY_AGENT_DISPLAY_NAME="Office PC Prod" \
cargo run -p onekey-files-agent
```

## 14. 代码改造建议

### 14.1 主要改动文件

- `crates/agent/src/config.rs`
- `crates/agent/src/main.rs`
- `crates/agent/Cargo.toml`

### 14.2 建议新增或更新

- `crates/agent/tests/agent_config.rs`
- `README.md`

### 14.3 依赖建议

建议增加：

- `serde_yaml`

继续复用：

- `serde`
- `thiserror`

## 15. 测试设计

建议至少覆盖以下测试：

### 15.1 默认行为

- 不提供配置文件，不提供 env，能生成默认配置

### 15.2 文件加载

- `onekey-agent.yaml` 存在时可正确解析
- `ONEKEY_AGENT_CONFIG_PATH` 指向文件时可正确解析
- 指向不存在文件时报错
- 文件内容非法时报错

### 15.3 覆盖逻辑

- 文件值覆盖默认值
- env 值覆盖文件值
- `ONEKEY_AGENT_ROOT_DIRS` 正确整体覆盖文件中的 `root_dirs`
- `ONEKEY_AGENT_TOKEN` 空字符串被视为未设置

### 15.4 校验逻辑

- `heartbeat_secs = 0` 报错
- `reconnect_secs = 0` 报错
- `agent_id` 为空报错
- `root_dirs` 最终为空时报错

## 16. 分阶段落地建议

### 16.1 第一阶段：最小设计闭环

- 引入 `AgentFileConfig`
- 引入 `AgentConfig::load()`
- 支持 `YAML + env + default`
- 保持原字段集合不变

### 16.2 第二阶段：错误质量和测试补齐

- 统一错误类型
- 补齐配置加载测试
- 更新 README 与部署示例

### 16.3 第三阶段：为后续扩展留口

在完成本阶段后，后续若要加入以下配置，可以继续沿用同一设计：

- 只读 roots
- 禁止路径列表
- root 别名与 root 元数据
- agent 能力开关

## 17. 风险与注意点

### 17.1 非法 env 从“静默回退”改为“显式报错”

这会提升正确性，但也意味着某些旧部署中的脏配置会在升级后暴露出来。

这不是缺点，而是行为收敛，但需要在发版说明中提示。

### 17.2 `hostname` 默认值语义不够理想

当前默认值更像平台标识而不是真实主机名。

本设计暂不顺手修复，避免把“配置源改造”与“字段语义修正”耦合在同一次改动中。

### 17.3 第一阶段不做热更新

配置只在启动时读取即可。

理由：

- 当前 `agent` 配置规模较小
- 热更新会引入运行时状态同步复杂度
- 不属于本次迁移的必要范围

## 18. 总结

这次设计的核心不是单纯“把 env 换成 YAML”，而是把 `agent` 配置能力收敛成统一的可扩展配置系统。

推荐最终落地形态为：

- 配置文件负责稳定配置
- env 负责敏感项与临时覆盖
- 默认值负责兜底
- 非法值在启动阶段显式失败
- 所有配置通过单一加载入口统一处理

这样既能保留当前项目的轻量特性，也能为后续 `agent` 配置持续扩展提供稳定基础。
