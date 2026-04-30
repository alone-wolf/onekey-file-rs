# T70-T75: Web UI 高级搜索任务包

## 状态

- [x] 已完成（2026-04-03）
- 对应设计: `015-web_ui_advanced_search_design.md`
- 执行方式: 本文件包含一组顺序执行的子任务，默认按 `T70 -> T75` 推进

## 目标

将 [015-web_ui_advanced_search_design.md](/Users/wolf/RustroverProjects/onekey-files-rs/docs_design/015-web_ui_advanced_search_design.md) 中定义的高级搜索方案，拆解为一组可以直接落地的开发任务，并保持当前 `web-ui` 的目录浏览心智不被破坏。

本任务包聚焦以下范围：

- 保留现有 `Quick Filter`
- 新增 `Advanced Search` 入口与搜索条件弹窗
- 增加服务端文件搜索接口 MVP
- 引入独立的搜索结果模式
- 复用现有文件列表、预览、右键菜单与多选逻辑
- 补基础验证与文档同步

## 依赖

- `015-web_ui_advanced_search_design.md`
- `054-web_vue_layout_tokens_and_panel_shell.md`
- `055-web_vue_read_only_browsing_flow.md`
- `057-web_vue_file_actions_preview_and_context_menu.md`
- `058-web_vue_tasks_events_and_session_resilience.md`
- 如需复用现有列表选择与排序模型，可参考 `014-web_file_table_and_selection.md`

## 统一约束

- 当前文件名 filter 必须保留，继续作为 `Quick Filter` 存在。
- 高级搜索结果不能伪装成真实目录，不得污染当前 `PathBar` 和目录导航历史。
- 高级搜索与目录浏览应共享文件操作能力，但不能共享同一份“当前目录列表”语义。
- 第一阶段先做最小可用闭环，不一次性上内容搜索、多 Agent 搜索和任务化搜索。
- 服务端接口命名应保持抽象，不与某个单一条件字段绑定。
- 搜索结果列表要尽量复用当前 `FilesTable` 交互能力，包括单选、多选、`Shift` 连选、右键菜单和双击行为。

## 建议改动范围

- `crates/common/src/*`
- `crates/server/src/app.rs`
- `crates/server/src/handlers.rs`
- `crates/server/src/*search*`（如需新增模块）
- `crates/server/tests/*`
- `web-ui/src/api/*`
- `web-ui/src/types/api.ts`
- `web-ui/src/stores/*`
- `web-ui/src/components/files/*`
- `web-ui/src/components/dialogs/*`
- `web-ui/src/components/actionbar/*`
- `web-ui/src/components/pathbar/*`
- `web-ui/src/styles/*`

---

## T70: 公共搜索模型与前后端接口骨架

### 状态

- [x] 已完成

### 目标

先定义一套稳定的文件搜索请求 / 响应模型，为后续服务端实现和前端接入建立统一契约。

### 范围

- 定义搜索请求体
- 定义搜索结果项
- 定义搜索响应体
- 暴露前端 API 调用入口

### 建议改动

- `crates/common/src/lib.rs`
- `crates/common/src/*`
- `web-ui/src/types/api.ts`
- `web-ui/src/api/*`

### 建议字段

- `base_path`
- `recursive`
- `name`
- `name_match_mode`
- `file_types`
- `extensions`
- `size_min`
- `size_max`
- `modified_after`
- `modified_before`
- `include_hidden`
- `case_sensitive`
- `limit`

### 验收标准

- 前后端共享统一搜索模型
- `web-ui` 可以通过 API 层调用搜索接口
- 类型定义足够表达第一阶段搜索条件

### 完成说明

- `crates/common/src/task.rs` 已定义统一的 `FileSearchRequest / FileSearchResponse / FileNameMatchMode`
- `web-ui/src/types/api.ts`、`web-ui/src/api/files.ts`、`web-ui/src/api/virtual-fs.ts` 已接入对应请求 / 响应类型
- 当前前端调用链已覆盖 `base_path / recursive / name / name_match_mode / file_types / extensions / size / modified / hidden / case_sensitive / limit`

---

## T71: Server 文件搜索接口 MVP

### 状态

- [x] 已完成

### 目标

实现最小可用的服务端文件搜索能力，支持“当前目录 / 递归搜索 + 名称匹配 + 类型过滤 + 隐藏文件控制”。

### 范围

- 新增 `POST /api/files/search`
- 接入 agent 文件系统访问能力
- 返回搜索结果列表与基础统计信息
- 做基础错误处理与边界控制

### 建议改动

- `crates/server/src/app.rs`
- `crates/server/src/handlers.rs`
- 如有必要新增 `crates/server/src/search.rs`
- `crates/server/tests/*`

### 第一阶段建议支持

- `base_path`
- `recursive`
- `name`
- `file_types`
- `include_hidden`
- `limit`

### 暂不要求

- 内容搜索
- 多 Agent 搜索
- 保存历史
- 任务化执行

### 验收标准

- 能针对指定 `agent + base_path` 返回稳定搜索结果
- 搜索失败时有明确错误响应
- 结果可被前端直接消费

### 完成说明

- `crates/server/src/app.rs` 已挂载 `POST /api/files/search`
- `crates/server/src/handlers.rs` 已实现搜索请求透传与日志记录
- `crates/agent/src/fs_ops.rs` 已支持递归 / 文件名匹配 / 类型 / 扩展名 / 大小 / 时间 / 隐藏文件过滤
- `crates/server/tests/e2e.rs` 已补搜索 MVP 闭环用例

---

## T72: Web UI 高级搜索状态与弹窗入口

### 状态

- [x] 已完成

### 目标

在不破坏现有 `Files Panel` 信息架构的前提下，引入高级搜索入口、搜索条件状态和弹窗表单。

### 范围

- 保留 `Quick Filter`
- 新增 `Advanced Search` 按钮
- 新增高级搜索弹窗
- 新增独立搜索状态 store / composable

### 建议改动

- `web-ui/src/components/files/*`
- `web-ui/src/components/dialogs/*`
- `web-ui/src/stores/*`
- `web-ui/src/styles/*`

### 建议字段

- 搜索范围
- 是否递归
- 文件名条件
- 文件类型
- 包含隐藏文件

### 验收标准

- 用户可以打开高级搜索弹窗并填写条件
- 提交后能触发真实搜索请求
- 现有 `Quick Filter` 行为保持不变

### 完成说明

- `web-ui/src/components/pathbar/PathBar.vue` 已提供 `Advanced Search` 入口
- `web-ui/src/components/files/DirectoryFilterInput.vue` 已明确保留为 `Quick Filter current folder`
- `web-ui/src/components/dialogs/AdvancedSearchDialog.vue` 已支持名称匹配、范围、类型、扩展名、大小、时间、隐藏文件、大小写与 limit
- `web-ui/src/stores/files.ts` 已维护独立搜索请求与结果状态

---

## T73: Search Results 模式与结果列表接入

### 状态

- [x] 已完成

### 目标

新增独立的搜索结果模式，保证搜索结果不污染“当前目录内容”的语义，同时最大程度复用当前文件列表展示与交互。

### 范围

- 在 `Files Panel` 中加入 `browse | search` 两种模式
- 新增 `Search Results Header`
- 结果列表复用现有表格能力
- 支持返回目录视图

### 建议改动

- `web-ui/src/components/files/FilesPanel.vue`
- `web-ui/src/components/files/FilesTable.vue`
- `web-ui/src/stores/*`
- `web-ui/src/styles/*`

### 推荐信息

- 搜索条件摘要
- 搜索范围摘要
- 命中数量
- `Back to Folder`
- `Modify Search`

### 验收标准

- 搜索结果和目录列表有明确边界
- `PathBar` 仍然只表达当前目录
- 返回目录后，原目录浏览状态仍然正常

### 完成说明

- `web-ui/src/stores/files.ts` 已区分 `browse | search` 两种结果语义
- `web-ui/src/components/files/FilesPanel.vue` 已新增 `Search Results Header`
- 搜索结果头部会展示条件摘要、范围、数量、截断状态与返回入口
- `Back to Folder` 返回后不会污染当前目录路径与导航历史

---

## T74: 搜索结果与现有文件交互复用

### 状态

- [x] 已完成

### 目标

让搜索结果尽量复用当前文件操作、预览、右键菜单和选择模型，避免维护第二套交互逻辑。

### 范围

- 单选 / 多选 / `Shift` 连选
- 双击打开文件夹 / 预览 / 下载
- 右键菜单
- 预览面板联动
- 选中摘要联动

### 建议改动

- `web-ui/src/components/files/*`
- `web-ui/src/composables/useFileActions.ts`
- `web-ui/src/stores/files.ts`
- `web-ui/src/stores/*search*`

### 关键注意

- 搜索结果中的“双击文件夹”应跳转到真实目录浏览，而不是在搜索结果内部展开
- 搜索结果的选中状态应与目录浏览状态解耦，避免互相污染

### 验收标准

- 搜索结果上的文件操作与目录视图保持一致体验
- 多选、右键、预览都可正常工作
- 搜索结果不会意外覆盖当前目录选中状态

### 完成说明

- `web-ui/src/stores/files.ts` 已分离目录选择状态与搜索结果选择状态
- `web-ui/src/components/files/FilesTable.vue` 已复用单选、多选、`Shift+点击`、`Shift+方向键`
- `web-ui/src/components/files/ContextMenu.vue`、`web-ui/src/composables/useFileActions.ts`、`web-ui/src/components/preview/PreviewPanel.vue` 已复用到搜索结果模式
- 搜索结果中的文件夹双击会跳回真实目录浏览，而不是在结果集内伪展开

---

## T75: 回归验证、空状态与文档同步

### 状态

- [x] 已完成

### 目标

为高级搜索补齐最小可用的空状态、错误状态、回归验证与文档收口，确保该能力在当前 `web-ui` 中是可交付的。

### 范围

- 搜索空状态
- 无结果状态
- 搜索失败提示
- 基础类型检查 / 构建验证
- 必要时补最小测试
- 同步 `docs_design` 与 `docs_dev` 索引

### 建议改动

- `web-ui/src/components/files/*`
- `web-ui/src/components/feedback/*`
- `web-ui/src/styles/*`
- `crates/server/tests/*`
- `docs_design/*`
- `docs_dev/*`

### 验收标准

- 存在清晰的“未搜索 / 搜索中 / 无结果 / 有结果 / 出错”状态
- `npm run typecheck`
- `npm run build`
- 如新增后端逻辑，补最小接口测试

### 完成说明

- `web-ui/src/stores/files.ts` 与 `web-ui/src/components/files/FilesPanel.vue` 已覆盖搜索中 / 无结果 / 出错 / 有结果状态
- `web-ui/src/components/dialogs/AdvancedSearchDialog.vue` 已补基础表单校验与失败 toast
- 已通过 `web-ui` 的 `npm run typecheck`
- 已通过 `web-ui` 的 `npm run build`
- 已通过 `web-ui` 的 `npm test`
- 已通过 `cargo test -p onekey-files-server --test e2e end_to_end_remote_file_flow`

---

## 建议执行顺序

建议严格按以下顺序推进：

1. `T70`：先定模型
2. `T71`：再做服务端 MVP
3. `T72`：再做前端入口和表单
4. `T73`：再接结果模式
5. `T74`：再复用现有交互能力
6. `T75`：最后做回归与文档收口

## 风险提示

- 如果过早把高级搜索塞进当前 `files store`，后续容易让目录浏览状态和搜索状态互相污染。
- 如果把搜索结果直接混入当前目录列表，`PathBar`、返回行为和文件夹双击语义都会变得混乱。
- 如果第一阶段一次性上大小、时间、扩展名和内容搜索，开发和验证成本会明显上升。

## 建议 PR 范围

建议按两到三个 PR 推进：

- PR1：`T70 + T71`
- PR2：`T72 + T73`
- PR3：`T74 + T75`

这样更容易验证“协议正确、结果正确、UI 正确”三个层面的闭环。
