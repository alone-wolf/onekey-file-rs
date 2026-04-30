# Web Files Panel No Selection 文案精简记录

## 基本信息

- 记录时间：2026-04-15 10:17 +0800
- 记录来源：用户追加意见
- 涉及范围：`web-ui/src/components/files/FilesPanel.vue`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：`Files Panel` 底部状态栏空选中态的 `No selection` 说明过于啰嗦，应精简为仅保留数量。

## 用户反馈

- 用户原话：`好的，我早就觉得 “No Selection” 太啰嗦了`

## 问题描述

- 当前目录视图或搜索视图在没有选中文件时显示 `N items • No selection`。
- 用户认为 `No selection` 属于冗余说明，希望状态栏只保留必要的信息。

## 修正方向

- 保留 `Files Panel` 底部状态指示器；
- 空选中态仅显示 `N items`；
- 有选中项时继续显示 `N items • M selected`；
- `Home View` 继续仅显示 `N items`；
- 不改动文件选择行为和 store 状态。

## 验收口径

- 没有选中文件时，底部状态栏不再显示 `No selection`；
- 有选中文件时，底部状态栏仍显示选中数量；
- `Home View` 仍仅显示数量；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
