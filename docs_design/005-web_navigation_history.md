# Web 目录导航与浏览器历史联动设计

本文件用于规划 Web 文件管理器中的目录导航如何与浏览器原生“前进”“后退”能力绑定。

目标是让用户在 Web 内进行目录浏览时，浏览器历史行为符合直觉，同时避免把不适合进入页面历史的临时 UI 状态一并写入。

## 1. 设计目标

需要解决的问题：

- 用户在目录树、面包屑、路径输入框、文件表格之间切换目录后，浏览器后退应回到上一个目录位置。
- 用户在多个 agent 之间切换时，浏览器后退应能回到上一个 agent 与其对应目录。
- 页面刷新后，如果 URL 中带有导航状态，前端应尽量恢复到该位置。
- 当前的目录浏览体验应保持单页应用风格，不引入完整后端路由系统。

## 2. 设计边界

本设计只把“浏览位置”绑定到浏览器历史，不把所有前端状态都写入历史。

纳入历史的状态：

- `agent`
- `path`

明确不纳入历史的状态：

- `showHidden`
- 当前筛选词 `filterQuery`
- 当前选中项 `selectedPaths`
- 预览状态 `preview`
- 任务面板状态
- 弹窗、右键菜单、toast
- 目录树展开缓存

这样做的原因：

- 浏览器前进/后退应表达“我之前浏览到哪里”，而不是“我当时页面上的所有临时 UI 细节”。
- `showHidden` 属于界面显示偏好，不属于页面位置语义；把它放入历史会让后退行为变得不稳定。

## 3. 页面历史模型

建议采用浏览器 `History API`：

- `history.pushState`
- `history.replaceState`
- `window.onpopstate`

URL 使用查询参数表达浏览位置：

```text
/?agent=agent-01-WPMBP14&path=%2FUsers%2Fwolf%2Fdocs
```

建议规则：

- `agent` 表示当前 agent id
- `path` 表示当前浏览目录
- 不额外引入 hash 路由
- 不在 URL 中写入 `showHidden`

### 3.1 使用全局导航栈，而不是按 agent 拆分独立栈

建议模型：

- 浏览器历史使用一个全局线性导航栈
- 每个 agent 仅保留各自的局部浏览上下文缓存

原因：

- 浏览器前进/后退天然是全局线性语义，应按用户真实操作顺序回退。
- 用户可能在不同 agent 之间频繁切换，全局栈才能正确表达跨 agent 的访问轨迹。
- 如果为每个 agent 单独维护历史栈，会导致浏览器后退行为偏离用户直觉，也会增加实现复杂度。

建议职责划分：

- 全局导航栈
  - 记录 `{ agentId, path }`
  - 用于浏览器 `pushState / replaceState / popstate`
- agent 局部缓存
  - 记录最近浏览目录、目录树展开状态、目录缓存等
  - 用于用户主动切回某个 agent 时恢复该 agent 的最近工作上下文

一句话约束：

- 浏览器级前进/后退使用全局栈
- agent 内部记忆使用局部缓存

## 4. 历史写入规则

### 4.1 应写入历史的操作

以下操作在成功完成目录跳转后应 `pushState`：

- 点击 agent 切换 agent
- 点击目录树节点进入目录
- 点击面包屑切换目录
- 点击 `Up` 返回上级目录
- 在路径输入框回车或点击 `Go`
- 双击目录进入目录

### 4.2 不应写入历史的操作

以下操作不应改变浏览器历史：

- 仅刷新当前目录
- 仅刷新 agent 列表
- 收到 websocket 在线状态变化
- 切换 `showHidden`
- 当前目录内筛选
- 单击/多选文件
- 打开或关闭预览
- 上传、下载、删除、重命名等操作本身

说明：

- 文件操作完成后如果只是刷新当前目录，不应新增历史记录。
- 历史只表达“页面位置变化”，不表达“页面数据重新加载”。

## 5. 启动恢复规则

页面初次加载时按以下顺序恢复状态：

1. 先请求 `/api/agents`
2. 解析当前 URL 中的 `agent` 与 `path`
3. 如果 `agent` 存在且在线，则优先选中该 agent
4. 如果 `path` 存在，则尝试打开该路径
5. 如果打开失败，则回退到该 agent 的首个根目录
6. 如果 URL 中的 agent 不存在，则回退到第一个可用 agent
7. 回退后用 `replaceState` 修正 URL

这样可以避免：

- 页面刷新后总是丢失浏览位置
- URL 指向无效 agent 或无效路径时保留脏状态

## 6. 浏览器后退/前进恢复规则

监听：

- `window.addEventListener("popstate", ...)`

恢复流程：

1. 从 `event.state` 或当前 URL 读取 `agent` 与 `path`
2. 切换到目标 agent
3. 打开目标 path
4. 如果 path 无效，则回退到该 agent 根目录
5. 恢复过程中不能再次 `pushState`

这里的关键点是区分“用户主动导航”和“浏览器历史恢复”。

建议在现有导航函数中增加一个 history 模式参数，例如：

- `push`
- `replace`
- `silent`

其中：

- `push` 用于用户主动导航
- `replace` 用于初始化修正 URL 或异常回退
- `silent` 用于 `popstate` 恢复，不写历史

## 7. 前端实现建议

当前前端主逻辑集中在：

- `web/static/app.js`

建议新增以下函数：

- `readNavigationStateFromUrl()`
  - 从 `window.location.search` 解析 `agent` 和 `path`
- `buildNavigationUrl({ agentId, path })`
  - 生成规范化 URL
- `writeNavigationHistory({ agentId, path }, mode)`
  - 统一处理 `pushState` / `replaceState`
- `restoreNavigationFromHistory(state, options)`
  - 处理初始化恢复和 `popstate`

建议改造以下已有函数：

- `loadAgents()`
  - 支持“首次加载后按 URL 恢复导航”
- `selectAgent(agentId, options)`
  - 增加历史模式控制
- `openPath(path, options)`
  - 只在成功打开目录后写历史
- `openParentDirectory()`
  - 复用 `openPath(..., { history: "push" })`

## 8. 推荐的数据结构

建议 history state 仅保留最小信息：

```json
{
  "agentId": "agent-01-WPMBP14",
  "path": "/Users/wolf/docs"
}
```

不建议把以下对象直接放入 history state：

- 整个 agent 列表
- 当前目录文件列表
- preview 内容
- tree cache

原因：

- 这些数据量更大
- 容易过期
- 恢复时仍然要重新走接口请求

同时建议保留一个独立于浏览器 history 的 agent 级缓存结构，例如：

```json
{
  "agentViews": {
    "agent-01": {
      "currentPath": "/Users/wolf/docs",
      "directoryExpanded": ["..."],
      "directoryCache": {}
    }
  }
}
```

说明：

- 该结构不是浏览器历史栈，不参与前进/后退。
- 该结构仅用于“主动切换 agent 时恢复最近浏览位置”。

## 9. 失败回退策略

### 9.1 URL 中的 agent 无效

处理方式：

- toast 提示 agent 不存在或不在线
- 选择第一个可用 agent
- 打开其根目录
- 使用 `replaceState` 修正 URL

### 9.2 path 无效或无权限

处理方式：

- toast 提示路径不可访问
- 回退到该 agent 根目录
- 使用 `replaceState` 修正 URL

### 9.3 当前无在线 agent

处理方式：

- 页面保持空态
- 不主动写入无意义历史
- 等待 agent 上线后再允许正常导航

## 10. 与现有功能的兼容要求

实现过程中需要保证：

- 当前按 agent 保存最近浏览路径的逻辑继续保留
- 浏览器历史恢复优先级高于“默认回根目录”
- `loadAgents(true)` 只做数据刷新，不额外写历史
- websocket 的 agent 在线状态变化不应触发历史污染
- 目录树、面包屑、表格双击、路径输入这四类入口都走同一套导航写历史逻辑

## 11. 验收标准

完成后至少应满足以下行为：

1. 用户从目录 A 进入目录 B，再进入目录 C，浏览器后退可依次回到 B、A。
2. 用户从 agent-1 切换到 agent-2，浏览器后退可回到 agent-1 的原目录。
3. 用户刷新页面后，如果 URL 中带有有效 `agent + path`，页面可恢复到对应目录。
4. 用户切换 `showHidden` 后，浏览器后退不会因为显示偏好改变而产生额外导航步骤。
5. URL 中的无效 agent 或无效 path 会被自动修正，不会导致页面卡死。

## 12. 实施顺序建议

建议按以下顺序落地：

1. 先实现 `agent + path` 的 URL 编解码与 `pushState/replaceState`
2. 再接入初始化恢复逻辑
3. 再接入 `popstate` 恢复逻辑
4. 最后统一各个导航入口，确保都走同一套历史写入函数

这样可以先把“可写历史”做好，再逐步解决“可恢复历史”和“入口一致性”问题。
