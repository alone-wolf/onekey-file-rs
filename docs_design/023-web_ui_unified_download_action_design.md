# Web UI 统一下载按钮设计

本文件基于 `docs_plan/023-web_ui_unified_download_action_plan.md`，用于定义 `web-ui` 中“合并两个下载按钮为一个统一入口”的具体方案。

## 1. 设计目标

- 在工具栏和相关菜单中只暴露一个 `Download` 入口。
- 保持底层两类实现不变：
  - 单文件直接下载
  - 流式 zip 下载
- 让统一入口的启用状态、tooltip、点击行为都可预测。
- 不影响现有 `Zip` 远端归档动作。

## 2. 设计边界

### 2.1 保持不变

- `download` capability
- `download_zip` capability
- 单文件下载 HTTP 接口
- `download-zip` HTTP 接口
- `Zip` 远端写盘动作

### 2.2 本轮改变

- 工具栏下载入口从两个按钮合并为一个
- 右键菜单等下载入口同步统一
- `useFileActions.ts` 增加统一下载视图模型与调度逻辑

## 3. 核心设计结论

### 3.1 UI 只保留一个 `Download`

统一入口文案固定为：

- `Download`

不再在主入口层面暴露：

- `Download as Zip`

因为对用户来说，目标是“把当前选择下载下来”；是否走 zip 属于系统根据选择态自动决定的实现细节。

### 3.2 内部仍保留两条下载实现

统一入口点击后只做一件事：

- 根据当前选择态把请求路由到合适的已有 helper

因此内部仍保留：

- `downloadSelection()`
- `downloadSelectionAsZip()`

同时新增统一调度函数，例如：

- `downloadSelectionSmart()`

这样可避免：

- 模板层分叉
- helper 被重新揉成一个大函数
- 以后扩展下载策略时再次拆分困难

### 3.3 `Zip` 必须继续独立

`Zip` 的含义仍然是：

- 在远端创建一个真实 zip 文件

因此它不能被统一下载按钮吞并，否则用户会失去：

- “即时导出下载”
- “远端持久归档”

这两类行为之间的明确区分。

## 4. 状态模型设计

## 4.1 新增统一下载模式

建议在 `useFileActions.ts` 中引入：

```ts
type UnifiedDownloadMode = "file" | "zip" | "disabled";
```

并提供：

- `unifiedDownloadMode`
- `canUnifiedDownload`
- `unifiedDownloadTooltip`
- `downloadSelectionSmart()`

其中：

- `unifiedDownloadMode`
  - 负责表达“此刻点下去会发生什么”
- `canUnifiedDownload`
  - 负责模板层禁用判断
- `unifiedDownloadTooltip`
  - 负责用户提示
- `downloadSelectionSmart()`
  - 负责最终分发到已有 helper

## 4.2 选择态到模式的映射

建议使用如下映射表：

| 选择态 | capability 条件 | 模式 | 结果 |
|---|---|---|---|
| 未选择 | 无 | `disabled` | 禁用 |
| 单个普通文件 | `download` | `file` | 直接下载 |
| 单个普通文件 | 无 `download` | `disabled` | 禁用 |
| 单个目录 | `download_zip` | `zip` | 下载 zip |
| 单个目录 | 无 `download_zip` | `disabled` | 禁用 |
| 多选任意条目 | `download_zip` | `zip` | 下载 zip |
| 多选任意条目 | 无 `download_zip` | `disabled` | 禁用 |

补充原则：

- 多选里即使全部是普通文件，也统一走 zip 下载
- 单目录不尝试走普通下载
- 只在“单个普通文件”这一种情形下走直接下载

## 4.3 禁用原因模型

建议不要只暴露布尔值，最好同时暴露禁用原因文本。

例如新增：

- `unifiedDownloadDisabledReason`

候选文案：

- `Select a file or folder to download`
- `Direct file download is not available for this location`
- `Zip download is not available for this selection`

然后：

- 若可用，tooltip 展示行为说明
- 若禁用，tooltip 展示禁用原因

## 5. Tooltip 与文案设计

## 5.1 工具栏 tooltip

建议规则如下：

- 未选择
  - `Select a file or folder to download`
- 单个普通文件且可下载
  - `Download selected file`
- 单个目录且可下载
  - `Download selected folder as zip`
- 多选且可下载
  - `Download selected items as zip`
- 单文件但无 `download`
  - `Direct file download is not available for this location`
- 目录 / 多选但无 `download_zip`
  - `Zip download is not available for this selection`

## 5.2 菜单文案

右键菜单与工具栏建议统一使用：

- `Download`

不建议菜单里继续写：

- `Download as Zip`

否则工具栏和菜单会产生术语分裂。

## 5.3 是否需要副图标提示 zip

本轮不建议在统一按钮上动态切换图标或叠加 `zip` 标识，原因是：

- 会把“统一入口”重新做回“实现感知入口”
- 视觉跳变增加
- 第一版先把 tooltip 和行为稳定下来更重要

如后续用户反馈希望更强提示，可再考虑：

- hover 时副说明
- 菜单二级说明

但不作为本轮前置要求。

## 6. 组件与代码设计

## 6.1 `useFileActions.ts`

建议保留现有：

- `canDownload`
- `canDownloadAsZip`
- `downloadSelection()`
- `downloadSelectionAsZip()`

因为它们仍然有内部复用价值。

在此基础上新增：

- `unifiedDownloadMode`
- `canUnifiedDownload`
- `unifiedDownloadTooltip`
- `downloadSelectionSmart()`

实现顺序建议：

1. 先抽出“当前选择对应哪种下载模式”的纯计算逻辑
2. 再基于该逻辑派生 tooltip / disabled reason
3. 最后由 `downloadSelectionSmart()` 做路由

## 6.2 `ActionBar.vue`

当前两个按钮：

- 下载单文件按钮
- 下载 zip 按钮

建议改为一个按钮：

- icon 继续使用 `download`
- `:disabled="!actions.canUnifiedDownload.value"`
- `:label="actions.unifiedDownloadTooltip.value"`
- `@click="actions.downloadSelectionSmart()"`

## 6.3 右键菜单 / 其他入口

若当前右键菜单也依赖 `canDownload` / `canDownloadAsZip`，则同步改成统一入口：

- 避免同一系统两套下载心智
- 降低维护成本

若存在极少量内部调用仍需显式区分，可继续保留底层 helper，不要求全部删除。

## 7. 测试设计

本轮应补前端测试，至少覆盖以下场景：

1. 未选择
   - `canUnifiedDownload = false`
   - tooltip 为禁用原因
2. 单个普通文件 + `download`
   - 模式为 `file`
   - 调用 `downloadSelection()`
3. 单个目录 + `download_zip`
   - 模式为 `zip`
   - 调用 `downloadSelectionAsZip()`
4. 多个文件 + `download_zip`
   - 模式为 `zip`
5. 混合选择 + `download_zip`
   - 模式为 `zip`
6. 单个目录但无 `download_zip`
   - 按钮禁用
7. 单个普通文件但无 `download`
   - 按钮禁用

测试重点应放在：

- 模式判定
- tooltip
- 调度路由

而不是重复覆盖已有下载 API 本身。

## 8. 回归关注点

- 单文件下载结果不回退
- 多选 / 目录下载仍正确走 zip
- `Zip` 远端归档按钮不受影响
- 中文文件名下载修复不受影响
- readonly root 下能力判断仍正确

## 9. 验收标准

- 工具栏仅保留一个下载按钮。
- 用户点击统一按钮时，行为与当前选择态一致。
- tooltip 能表达当前行为或禁用原因。
- 右键菜单与工具栏术语一致。
- 前端测试覆盖主要模式分支。

## 10. 结论

最佳实现方式是：

> 在 `web-ui` 视图层新增统一下载状态机与调度入口，但继续复用底层单文件下载与流式 zip 下载 helper。

这样能同时满足：

- 用户体验更顺
- 前端模板更简单
- 实现边界继续清晰
- 不影响既有后端能力设计
