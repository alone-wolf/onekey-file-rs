# T89: Web UI 统一下载按钮任务包

## 状态

- [x] 已编写（2026-04-10）
- [x] 已完成（2026-04-10）
- 对应规划: `docs_plan/023-web_ui_unified_download_action_plan.md`
- 对应设计: `docs_design/023-web_ui_unified_download_action_design.md`

## 目标

基于 `docs_design/023-web_ui_unified_download_action_design.md`，将 `web-ui` 中原有两个下载按钮合并为一个统一入口，并确保内部仍按选择态路由到“单文件下载”或“流式 zip 下载”。

## 范围

- `web-ui/src/composables/useFileActions.ts`
- `web-ui/src/components/actionbar/ActionBar.vue`
- `web-ui` 内其他下载入口（如右键菜单）
- 前端最小测试或类型验证

## 非范围

- 不修改 `common` / `agent` / `server`
- 不修改 `Zip` 远端归档动作语义
- 不修改底层下载 API

## T89.1: 收敛统一下载状态模型

### 状态

- [x] 已完成（2026-04-10）

### 实施步骤

1. 保留现有单文件下载与 zip 下载 helper。
2. 新增统一下载模式判定：
   - `file`
   - `zip`
   - `disabled`
3. 新增聚合状态：
   - `canUnifiedDownload`
   - `unifiedDownloadTooltip`
   - `downloadSelectionSmart()`
4. 为禁用态补充明确原因文案。

### 验收标准

- 模板层可只依赖统一下载状态。
- 内部仍能复用现有两个下载 helper。

## T89.2: 合并工具栏与菜单下载入口

### 状态

- [x] 已完成（2026-04-10）

### 实施步骤

1. 在工具栏中删除双下载按钮，替换为单个 `Download` 按钮。
2. 让该按钮根据统一状态动态：
   - 控制禁用
   - 展示 tooltip
   - 执行统一调度
3. 同步更新右键菜单等下载入口，避免术语和行为不一致。

### 验收标准

- 工具栏仅保留一个下载按钮。
- 菜单入口与工具栏行为一致。

## T89.3: 验证与回归

### 状态

- [x] 已完成（2026-04-10）

### 实施步骤

1. 覆盖主要选择态：
   - 未选择
   - 单文件
   - 单目录
   - 多选
   - 混合选择
2. 验证 capability 缺失时的禁用状态与文案。
3. 执行前端类型检查 / 测试。

### 验收标准

- 单文件仍走直接下载。
- 单目录 / 多选 / 混合选择走 zip 下载。
- `Zip` 远端归档按钮不受影响。

### 完成说明

- 已新增统一下载模式判定与 tooltip 逻辑。
- 已将工具栏双下载按钮合并为单按钮。
- 已同步收敛右键菜单下载入口。
- 已补充 `download-mode` 纯函数测试并通过类型检查。
