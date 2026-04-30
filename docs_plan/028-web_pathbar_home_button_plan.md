# Web PathBar Home 按钮规划

## 1. 背景

当前 `PathBar` 左侧提供 `Up` 按钮，但缺少一个可以直接回到资源主页 `/agents` 的显式入口。

用户希望在 `Up` 按钮左侧增加 `Home` 按钮，用于一键返回 `/agents`，并且该导航动作需要写入浏览器导航栈，便于后续前进/后退恢复。

## 2. 目标

- 在 `PathBar` 左侧新增 `Home` 按钮；
- `Home` 按钮位于 `Up` 按钮左边；
- 点击 `Home` 导航到 `/agents`；
- 该操作默认使用 `push` 写入导航栈；
- 不影响现有 `Up`、面包屑编辑、`Copy` 与 `Advanced Search` 行为。

## 3. 范围

### 3.1 本次纳入

- 扩展 `ActionIcon` 支持 `home` 图标；
- 在 `PathBar` 中新增 `Home` 按钮与点击处理；
- 复用现有导航 store 的 push 导航能力；
- 补充本次流程文档与前端类型检查。

### 3.2 本次不纳入

- 不修改 `Up` 的父路径计算规则；
- 不调整 `Home` 以外其他按钮布局；
- 不改 URL 参数结构；
- 不新增专门的路径栏单元测试。

## 4. 实施顺序

1. 先确认现有导航 store 默认 history 行为；
2. 再补充 `plan / design / dev` 文档；
3. 再增加 `home` 图标与 `PathBar` 按钮；
4. 最后运行前端类型检查。

## 5. 依赖关系

- 依赖 `web-ui/src/stores/navigation.ts` 中 `navigateToPath()` 的默认 `push` 历史行为；
- 依赖 `web-ui/src/lib/virtual-path.ts` 中 `buildAgentsHomePath()`；
- 依赖 `web-ui/src/components/actionbar/ActionIcon.vue` 的图标映射机制。

## 6. 验收口径

- `Home` 按钮显示在 `Up` 左侧；
- 点击后进入 `/agents`；
- 浏览器后退可以回到点击前页面，证明该导航被写入历史栈；
- `Up`、`Copy`、`Advanced Search` 行为不回退；
- `cd web-ui && npm run typecheck` 通过。
