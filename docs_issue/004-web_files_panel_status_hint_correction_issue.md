# Web Files Panel 状态栏说明文案纠偏记录

## 基本信息

- 记录时间：2026-04-15 10:03 +0800
- 记录来源：用户追加意见
- 涉及范围：`web-ui/src/components/files/FilesPanel.vue`、`web-ui/src/styles/components.css`、`docs_plan/`、`docs_design/`、`docs_dev/`
- 问题结论：上一版实现误删了整个底部状态指示器；实际需求是保留状态指示器，仅删除后半截说明性文案。

## 用户反馈

- 用户原话：`你误解了，不是删除选择指示器，仅删除后半截儿的 “Double Click to open”这种说明，用户不需要这种介绍`

## 问题描述

- 当前工作区版本把 `Files Panel` 底部状态栏整块移除，导致项目数量与选中数量提示一起消失。
- 该结果超出了用户真实诉求，属于需求理解偏差，而不是一次纯样式精简。

## 修正方向

- 恢复 `Files Panel` 底部状态指示器；
- `Home View` 下仅保留数量信息，例如 `N items`；
- 删除 `Double-click to open` 这类说明性后缀；
- 目录视图与搜索视图继续保留已有数量/选中态表达；
- 同步修正本次 `plan / design / dev` 文档语义。

## 验收口径

- `Files Panel` 底部状态栏重新可见；
- `Home View` 不再显示 `Double-click to open`；
- 目录视图与搜索视图仍显示数量和选择状态；
- `cd web-ui && npm run typecheck` 通过；
- `cd web-ui && npm run build` 通过。
