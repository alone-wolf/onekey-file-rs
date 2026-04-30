# T63: 服务端受管 Roots 与 Agents API

## 状态

- [x] 已完成
- 完成时间: 2026-04-03
- 验证方式:
  - `cargo test -p onekey-files-server --test e2e`
  - `cargo test --workspace`

## 目标

把当前偏裸的 `agent/root_dirs` 模型升级为 `agents + managed_roots` 可治理资源模型，并提供最小查询接口。

## 前置依赖

- `docs_dev/062-freeze_domain_and_virtual_path.md`

## 交付物

- `GET /api/v1/agents`
- `GET /api/v1/roots`
- `GET /api/v1/roots/{root_id}`
- 临时 `root_dirs -> ManagedRoot` 包装逻辑

## 设计重点

- 允许当前 agent 继续上报 `root_dirs`
- server 内部先包装成临时 `ManagedRoot`
- 不要求这一阶段就把 root 管理做成完整后台配置系统

## 建议改动范围

- server 端 agent 注册/查询逻辑
- server 端资源聚合层
- API schema
- 前端 `src/api/agents.ts`
- 新增：`src/api/resources.ts`

## 实施步骤

1. 在 server 端增加 `ManagedRoot` 输出结构
2. 根据当前 `agent.root_dirs` 生成临时 root：
   - `root_id`
   - `alias`
   - `display_name`
   - `virtual_path_prefix`
   - `readonly=false`
   - `visible=true`
3. 新增 `GET /api/v1/agents`
4. 新增 `GET /api/v1/roots`
5. 前端新增资源查询 API 封装
6. 保持旧 `/api/agents` 不破坏现有页面

## 建议数据输出

- `Agent` 输出中可先不内嵌全部 roots
- `GET /api/v1/roots` 作为统一树的主数据源

## 验收标准

- 前端能同时拿到 agents 和 managed roots
- 每个 root 都有稳定 `root_id` 和 `virtual_path_prefix`
- 旧页面不因新增接口而失效

## 风险提示

- `alias` 自动生成规则一定要稳定，否则 URL 和缓存会抖动

## 建议 PR 范围

- 服务端 API + 前端资源查询封装，不碰大规模 UI
