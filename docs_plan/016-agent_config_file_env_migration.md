# Agent 配置从纯 Env 迁移到“配置文件 + Env”规划

## 状态

- [x] 已规划（2026-04-04）
- [ ] 待实现

## 1. 背景

当前 `agent` 配置仅来自环境变量，入口在 `crates/agent/src/config.rs` 的 `AgentConfig::from_env()`，启动时由 `crates/agent/src/main.rs` 直接加载。

这种方式在本地开发和临时启动时足够简单，但在长期运行、批量部署、跨环境复制以及后续扩展配置项时会有几个问题：

- 配置项分散在 shell/env 中，可读性和可审计性较差。
- 非敏感配置与敏感配置没有分层，维护成本高。
- 后续新增配置项时，默认值、校验和文档容易分散。
- 很难沉淀一份可复用的 agent 实例配置模板。

因此建议把 `agent` 配置升级为：

- **配置文件承载稳定配置**
- **环境变量承载覆盖项和敏感项**
- **最终优先级为：Env > 配置文件 > 代码默认值**

## 2. 目标

- 为 `agent` 引入结构化配置文件。
- 保持现有 env 启动方式兼容。
- 明确 env 覆盖配置文件的合并规则。
- 为后续扩展更多 agent 配置项保留统一入口。
- 补齐配置解析、校验、默认值和测试闭环。

## 3. 非目标

- 本次不引入数据库或远程配置中心。
- 本次不强制要求所有部署都必须使用配置文件。
- 本次不改造 `server` 配置体系。
- 本次不引入复杂 CLI 参数体系；优先保持当前启动方式简单。

## 4. 建议方案

### 4.1 配置文件格式

建议使用 `YAML`，原因：

- Rust 生态成熟，和 `serde` 配合自然。
- 对字符串、数组、整数、布尔值表达清晰。
- 比 `.env` 更适合结构化配置。
- 后续若要与 `server` 统一配置风格，也更容易延展。
- 对运维和配置文件场景更常见，可读性更直观。

建议文件名：

- 默认约定：`onekey-agent.yaml`

建议通过环境变量指定路径：

- `ONEKEY_AGENT_CONFIG_PATH`

### 4.2 加载优先级

统一加载顺序建议如下：

1. 构造代码默认值
2. 如果存在配置文件，则加载配置文件覆盖默认值
3. 如果存在环境变量，则使用环境变量覆盖配置文件值
4. 对最终配置执行统一校验

最终优先级：

- `Env > Config File > Default`

### 4.3 配置文件发现策略

建议采用“显式指定 + 约定默认文件”的折中策略：

1. 如果设置了 `ONEKEY_AGENT_CONFIG_PATH`，则按该路径加载
   - 文件不存在：启动失败
   - 文件格式错误：启动失败
2. 如果未设置 `ONEKEY_AGENT_CONFIG_PATH`
   - 检查当前工作目录下 `onekey-agent.yaml`
   - 若存在则加载
   - 若不存在则继续走纯 env/default 模式

这样可以同时满足：

- 生产部署可显式指定配置路径
- 本地开发可零参数使用默认文件
- 老的纯 env 启动方式不被破坏

## 5. 配置模型设计

### 5.1 拆分“文件配置模型”和“运行时最终配置模型”

建议新增两层结构：

- `AgentFileConfig`
  - 面向 `YAML` 反序列化
  - 字段大多为 `Option<T>`
- `AgentConfig`
  - 最终运行时配置
  - 字段为完整值，已经带默认值并完成校验

建议额外新增：

- `AgentConfigError`
  - 负责表示文件不存在、解析失败、字段非法、env 非法等错误

### 5.2 推荐字段映射

建议配置文件字段与现有 env 一一对应，便于迁移：

- `server_url`
- `agent_id`
- `agent_token`
- `display_name`
- `hostname`
- `root_dirs`
- `heartbeat_secs`
- `reconnect_secs`

其中：

- `os`
- `arch`
- `version`

仍建议继续由运行时自动生成，不放入配置文件。

### 5.3 推荐 YAML 示例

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

敏感项如 `agent_token` 可以支持写入文件，但建议优先通过 env 注入：

```bash
ONEKEY_AGENT_TOKEN=xxx cargo run -p onekey-files-agent
```

## 6. 加载接口重构建议

### 6.1 替换 `from_env()` 为统一入口

建议把当前：

- `AgentConfig::from_env() -> Self`

重构为：

- `AgentConfig::load() -> Result<Self, AgentConfigError>`

内部再拆分为若干小函数：

- `AgentConfig::defaults()`
- `AgentFileConfig::load_from_path(...)`
- `AgentConfig::apply_file_config(...)`
- `AgentConfig::apply_env_overrides()`
- `AgentConfig::validate()`

### 6.2 `main.rs` 启动逻辑调整

`crates/agent/src/main.rs` 建议改为显式处理配置错误：

- 配置缺失或格式非法时，直接启动失败
- 错误信息明确指出是文件问题、env 问题还是字段校验问题

这样比当前“多数非法值静默回退默认值”的行为更可控。

## 7. 字段级合并规则

建议逐字段覆盖，而不是“env 一旦存在就整块替换”：

- 标量字段：env 有值时直接覆盖文件值
- `agent_token`：env 非空时覆盖文件值；空字符串按“未设置”处理
- `root_dirs`：env 若设置 `ONEKEY_AGENT_ROOT_DIRS`，则整体覆盖文件中的 `root_dirs`
- `heartbeat_secs` / `reconnect_secs`：env 若存在且可解析，则覆盖文件值；非法值报错

这样规则最简单，也与当前 env 语义一致。

## 8. 兼容性策略

### 8.1 保持现有 env 名称不变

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

### 8.2 保持老部署可直接升级

如果用户完全不提供配置文件，行为应与当前尽量一致：

- 默认值仍可工作
- 纯 env 启动仍可工作

### 8.3 敏感项建议

建议在文档层强调：

- `agent_token` 优先使用 env 注入
- 配置文件更适合放稳定的非敏感配置

## 9. 代码改动范围建议

核心改动建议落在：

- `crates/agent/src/config.rs`
- `crates/agent/src/main.rs`
- `crates/agent/Cargo.toml`

配套建议新增或更新：

- `crates/agent/tests/agent_config.rs`
- `README.md`
- `docs_dev` 中与 agent 启动方式相关的文档（如后续需要）

## 10. 依赖建议

建议在 workspace 或 `crates/agent` 增加：

- `serde_yaml`

继续复用：

- `serde`

如果希望把路径查找逻辑更清晰，也可以考虑引入：

- `thiserror`（已存在，可直接复用）

## 11. 实施拆分

### 11.1 Phase 1：配置模型和解析骨架

- 引入 `AgentFileConfig`
- 引入 `AgentConfigError`
- 加入 `yaml` 解析能力
- 实现配置文件加载与默认文件发现

### 11.2 Phase 2：Env 覆盖与统一校验

- 实现 `Env > File > Default` 合并
- 对数字、路径列表、空字符串进行统一校验
- 把静默回退改为显式错误

### 11.3 Phase 3：启动入口与文档

- `main.rs` 改为调用 `AgentConfig::load()`
- 输出清晰的配置错误日志
- 在 `README.md` 补充配置示例和优先级说明

### 11.4 Phase 4：测试闭环

至少补齐以下测试：

- 仅默认值可启动
- 仅配置文件可加载
- 仅 env 可加载
- env 覆盖配置文件
- `ONEKEY_AGENT_CONFIG_PATH` 指向不存在文件时报错
- YAML 非法时报错
- 数字字段非法时报错
- `root_dirs` 解析与覆盖符合预期

## 12. 验收标准

- `agent` 支持从 `onekey-agent.yaml` 读取配置。
- `ONEKEY_AGENT_CONFIG_PATH` 可显式指定配置文件路径。
- 环境变量优先级高于配置文件。
- 不提供配置文件时，旧的纯 env 启动方式仍然可用。
- 非法配置会在启动阶段给出明确错误，而不是静默吞掉。
- 至少有一组自动化测试覆盖“文件配置 + env 覆盖”闭环。

## 13. 风险与注意点

- 当前 `from_env()` 中部分字段解析失败会静默使用默认值，改成显式报错后可能暴露旧部署中的脏配置，需要在发版说明中强调。
- `root_dirs` 当前默认值依赖 `cwd`，引入配置文件后仍需保留这一默认行为，避免本地体验退化。
- 若未来 `server` 也要引入配置文件，建议复用相同设计范式，避免两套配置哲学分叉。

## 14. 推荐落地顺序

建议按以下顺序执行：

1. 先改 `crates/agent/src/config.rs`，建立可测试的加载与合并逻辑
2. 再改 `crates/agent/src/main.rs`，接入新的 `load()` 入口
3. 再补 `crates/agent/tests/agent_config.rs`
4. 最后更新 `README.md` 和示例配置

## 15. 总结

这次改造的核心不是“把 env 换成文件”，而是把 `agent` 配置体系升级为统一的三层模型：

- 默认值负责兜底
- 配置文件负责稳定配置
- env 负责敏感项和运行时覆盖

建议最终统一收敛到：

- **单一加载入口**
- **明确优先级**
- **显式错误**
- **可测试**

这样后续无论继续加 `agent` 能力，还是推广到 `server`，都会更稳。
