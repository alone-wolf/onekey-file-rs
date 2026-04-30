# T76-T80: Agent 配置文件 + Env 迁移任务包

## 状态

- [x] 已完成（2026-04-05）
- 对应设计: `018-agent_config_file_env_migration.md`
- 执行方式: 本文件包含一组顺序执行的子任务，默认按 `T76 -> T80` 推进

## 目标

将 `docs_design/018-agent_config_file_env_migration.md` 中定义的 `agent` 配置迁移设计，拆解为一组可以直接落地的开发任务，并在不破坏现有纯 env 启动方式的前提下，把 `agent` 配置升级为 `YAML + env + default` 三层模型。

本任务包聚焦以下范围：

- 为 `agent` 引入 `YAML` 配置文件能力
- 保持现有 env 名称兼容
- 建立统一优先级：`Env > Config File > Default`
- 把配置错误从“静默回退”收敛为“显式失败”
- 补齐测试、示例配置和文档

## 依赖

- `018-agent_config_file_env_migration.md`
- 如需参考当前实现，可先查看 `004-agent_runtime_connection.md`
- 如需参考配置校验风格，可参考 `034-server_auth_config_and_runtime_state.md`

## 统一约束

- 当前 env 变量名称必须保持兼容，不得随意重命名。
- 第一阶段不引入 CLI 参数解析，只允许通过默认文件和 `ONEKEY_AGENT_CONFIG_PATH` 指定配置路径。
- 第一阶段配置文件采用扁平 `YAML` 结构，不引入嵌套段落。
- `agent_token` 可以支持写入配置文件，但文档和示例必须明确推荐优先通过 env 注入。
- 非法配置必须在启动阶段失败，不能继续静默退回默认值。
- 不在本任务包中顺手修复 `hostname` 默认值语义问题；若需调整，后续单独立项。

## 建议改动范围

- `crates/agent/src/config.rs`
- `crates/agent/src/main.rs`
- `crates/agent/Cargo.toml`
- `crates/agent/tests/*`
- `README.md`
- 如需提供示例，可新增仓库根目录示例配置文件

---

## T76: Agent YAML 配置模型与加载骨架

### 状态

- [x] 已完成（2026-04-05）

### 目标

先建立 `YAML` 配置文件的最小加载骨架，把当前“只有 env”的配置入口扩展为“默认值 + 可选文件配置”。

### 范围

- 新增 `AgentFileConfig`
- 新增配置文件发现逻辑
- 新增 `YAML` 反序列化能力
- 保留现有 `AgentConfig` 运行时字段集合

### 建议改动

- `crates/agent/src/config.rs`
- `crates/agent/Cargo.toml`

### 实施步骤

1. 在 `crates/agent/Cargo.toml` 增加 `serde_yaml`
2. 在 `config.rs` 中新增 `AgentFileConfig`
3. 增加默认配置文件名约定：`onekey-agent.yaml`
4. 增加 `ONEKEY_AGENT_CONFIG_PATH` 读取逻辑
5. 实现：
   - 显式路径优先
   - 否则检查当前工作目录默认文件
   - 未找到默认文件时允许继续走纯 env/default 模式
6. 增加从文件读取并解析为 `AgentFileConfig` 的函数

### 关键注意

- 显式指定的配置路径如果不存在，必须报错。
- 默认文件自动发现失败时，不能报错，只能视为“未提供配置文件”。
- 这一阶段先不动 env 覆盖规则，只完成文件层骨架。

### 验收标准

- `agent` 能发现默认 `onekey-agent.yaml`
- `ONEKEY_AGENT_CONFIG_PATH` 能指定自定义路径
- `YAML` 文件可被正确解析为 `AgentFileConfig`
- 显式路径不存在时会给出明确错误

### 完成说明

- `crates/agent/src/config.rs` 已新增 `AgentFileConfig`
- 已支持默认文件名 `onekey-agent.yaml`
- 已支持 `ONEKEY_AGENT_CONFIG_PATH`
- 已实现显式路径优先与默认文件自动发现
- 已接入 `serde_yaml`

---

## T77: 统一加载入口、Env 覆盖与最终校验

### 状态

- [x] 已完成（2026-04-05）

### 目标

把当前 `AgentConfig::from_env()` 重构为统一加载入口 `AgentConfig::load()`，真正实现 `Env > Config File > Default` 的逐字段覆盖和最终校验。

### 范围

- 引入 `AgentConfig::load()`
- 实现默认值、文件配置、env 覆盖三层合并
- 引入统一校验逻辑
- 引入配置错误类型

### 建议改动

- `crates/agent/src/config.rs`

### 实施步骤

1. 引入 `AgentConfigError`
2. 拆出 `AgentConfig::defaults()`
3. 实现 `apply_file_config(...)`
4. 实现 `apply_env_overrides()`
5. 实现 `validate()`
6. 用 `load()` 串起完整流程

### 建议覆盖规则

- `server_url` / `agent_id` / `display_name` / `hostname`
  - env 非空时覆盖文件值
- `agent_token`
  - env 非空时覆盖文件值
  - env 空字符串视为未设置
- `root_dirs`
  - `ONEKEY_AGENT_ROOT_DIRS` 存在时整体覆盖文件值
  - 继续沿用逗号分隔语义
- `heartbeat_secs` / `reconnect_secs`
  - env 存在时覆盖文件值
  - 非法值报错

### 建议校验项

- `server_url` 非空
- `agent_id` 非空
- `display_name` 非空
- `hostname` 非空
- `root_dirs` 最终非空
- `heartbeat_secs > 0`
- `reconnect_secs > 0`

### 验收标准

- 存在统一入口 `AgentConfig::load()`
- 合并优先级符合 `Env > Config File > Default`
- 非法 env 或非法文件值会显式报错
- `root_dirs` 最终会完成规范化处理

### 完成说明

- `AgentConfig::from_env()` 已收敛为 `AgentConfig::load()`
- 已实现 `defaults -> file -> env -> validate` 的统一加载链路
- 已新增 `AgentConfigError`
- 已实现 `server_url`、`agent_id`、`display_name`、`hostname`、`root_dirs`、心跳与重连间隔的统一校验

---

## T78: 启动接入与配置错误可观察性

### 状态

- [x] 已完成（2026-04-05）

### 目标

让 `agent` 启动流程真正接入新的配置加载入口，并确保配置错误对用户是明确可见的。

### 范围

- `main.rs` 改用 `AgentConfig::load()`
- 配置错误时终止启动
- 输出清晰错误信息

### 建议改动

- `crates/agent/src/main.rs`
- 如有必要补少量日志格式优化，可同步改 `crates/common/src/logging.rs`

### 实施步骤

1. 将 `main.rs` 中的 `AgentConfig::from_env()` 替换为 `AgentConfig::load()`
2. 配置失败时返回明确错误
3. 确保错误信息能区分：
   - 配置文件不存在
   - 配置文件解析失败
   - env 非法
   - 最终字段校验失败
4. 启动成功时保留现有启动日志，不改变 runtime 行为

### 关键注意

- 不要在这一阶段顺手改动 `AgentRuntime` 业务逻辑。
- 重点是“配置失败早停”，不是修改连接行为。

### 验收标准

- 合法配置下 `agent` 正常启动
- 非法配置下 `agent` 启动失败
- 失败时日志或错误信息足够定位问题来源

### 完成说明

- `crates/agent/src/main.rs` 已改用 `AgentConfig::load()`
- 配置加载失败时会记录 `agent.config.load` 错误日志并终止启动
- `AgentRuntime` 运行逻辑未被本任务改动

---

## T79: 配置加载测试与回归验证

### 状态

- [x] 已完成（2026-04-05）

### 目标

为新的双源配置机制补齐最小可交付测试，确保默认值、文件配置、env 覆盖和错误处理都可回归。

### 范围

- 新增配置加载测试
- 覆盖成功路径和失败路径
- 保证纯 env 模式不回归

### 建议改动

- `crates/agent/tests/agent_config.rs`
- 如现有结构更适合，也可在 `crates/agent/src/config.rs` 内补单元测试

### 建议测试用例

- 不提供配置文件、不提供 env，能生成默认配置
- 提供默认 `onekey-agent.yaml` 时可正确加载
- `ONEKEY_AGENT_CONFIG_PATH` 指向文件时可正确加载
- `ONEKEY_AGENT_CONFIG_PATH` 指向不存在文件时报错
- 非法 `YAML` 时报错
- env 可覆盖文件值
- `ONEKEY_AGENT_ROOT_DIRS` 能整体覆盖文件中的 `root_dirs`
- `ONEKEY_AGENT_TOKEN` 空字符串按未设置处理
- `ONEKEY_AGENT_HEARTBEAT_SECS=0` 报错
- `ONEKEY_AGENT_RECONNECT_SECS=abc` 报错
- 纯 env 启动路径仍兼容当前行为

### 建议验证命令

- `cargo test -p onekey-files-agent`
- 如有必要，再跑 `cargo test --workspace`

### 验收标准

- 至少有一组自动化测试覆盖“默认值 + 文件 + env 覆盖”闭环
- 失败场景能稳定断言错误类型或错误文本
- 纯 env 模式没有被本次改造破坏

### 完成说明

- 已在 `crates/agent/src/config.rs` 中补齐 11 个配置加载与错误处理测试
- 已覆盖默认值、默认文件、显式路径、非法 YAML、env 覆盖、空 token、非法数值与纯 env 模式
- 已通过 `cargo test -p onekey-files-agent`

---

## T80: 文档、示例配置与迁移说明收口

### 状态

- [x] 已完成（2026-04-05）

### 目标

补齐用户可消费的配置示例和迁移说明，让新配置方式可以直接被使用，而不是只停留在代码层。

### 范围

- 更新 README
- 增加示例配置
- 说明优先级与推荐用法

### 建议改动

- `README.md`
- 可选新增：`onekey-agent.example.yaml`
- 如有必要，补 `docs_dev` / `docs_design` 状态同步

### 实施步骤

1. 在 `README.md` 说明三层优先级：
   - `Env > Config File > Default`
2. 说明默认文件名：
   - `onekey-agent.yaml`
3. 说明显式路径 env：
   - `ONEKEY_AGENT_CONFIG_PATH`
4. 补一个可直接复制的 `YAML` 示例
5. 明确推荐：
   - 稳定配置放文件
   - `agent_token` 优先用 env 注入
6. 视情况补一个 `onekey-agent.example.yaml`

### 验收标准

- README 中能看懂如何使用配置文件
- 存在一个最小可用的示例配置
- 用户能明确知道敏感项优先走 env

### 完成说明

- `README.md` 已补充 `Env > Config File > Default` 优先级说明
- `README.md` 已补充 `onekey-agent.yaml` 与 `ONEKEY_AGENT_CONFIG_PATH` 的使用方式
- 已新增 `onekey-agent.example.yaml`
- README 已明确推荐 `ONEKEY_AGENT_TOKEN` 优先通过 env 注入

---

## 建议执行顺序

建议严格按以下顺序推进：

1. `T76`：先建文件配置骨架
2. `T77`：再做合并与校验闭环
3. `T78`：再接入真实启动入口
4. `T79`：再补测试和回归
5. `T80`：最后做文档与示例收口

## 风险提示

- 如果在 `T76` 就过早把 env 覆盖逻辑一起重写，容易让问题定位混在“文件解析”和“覆盖规则”之间。
- 如果在 `T77` 仍保留非法值静默回退，最终双源配置会继续延续旧问题，设计目标就没有真正实现。
- 如果 `T78` 配置失败仍然继续启动，用户会误以为配置生效，问题会更隐蔽。
- 如果 `T79` 没有覆盖显式路径不存在和非法 `YAML`，后续很容易在部署环境踩坑。

## 建议 PR 范围

建议按两到三个 PR 推进：

- PR1：`T76 + T77`
- PR2：`T78 + T79`
- PR3：`T80`

这样更容易分别验证“配置骨架正确”“启动行为正确”“文档可用”三类结果。
