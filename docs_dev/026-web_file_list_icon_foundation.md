# T26: Web 文件列表图标骨架与类型映射

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `node --check web/static/app.js`

## 目标

为 `Files` 列表建立最小可用的文件图标体系骨架，先把目录与文件彻底分离，再补上按文件类别映射图标的基础逻辑，为后续样式收口和更多视图复用提供统一入口。

## 依赖

- `014-web_file_table_and_selection.md`
- `017-web_preview_and_polish.md`
- `008-web_file_list_icon_system.md`

## 范围

- 在 SVG sprite 中补齐基础图标类别。
- 定义文件扩展名到图标类别的映射规则。
- 增加 `getEntryIconKind(entry)` 一类的前端分类函数。
- 改造 `renderNameCell()`，替换当前字母徽标。

## 建议改动

- `web/static/index.html`
- `web/static/app.js`

建议新增或补强：

- `getEntryIconKind(entry)`
- `renderEntryIcon(kind)`
- 若干扩展名 `Set`

建议至少覆盖以下类别：

- `folder`
- `file`
- `code`
- `text`
- `archive`
- `image`
- `audio`
- `video`
- `document`

## 关键要求

- 目录必须始终显示 `folder` 图标。
- 未识别文件必须稳定回退到 `file` 图标。
- 图标分类必须优先按“类别”而不是为每种扩展名单独编码。
- 替换图标后，文件列表选择、双击和右键菜单行为不能受影响。

## 交付物

- 一套可用的基础 SVG 文件图标。
- 文件类别识别与映射逻辑。
- 已替换当前字母徽标的文件列表名称列。

## 验收标准

- 目录、未知文件、代码、文本、压缩包、媒体和办公文档能落到对应图标类别。
- 图标替换后，文件列表仍然能正常选择、打开和操作。
- 当前代码中出现统一的图标分类入口，而不是把判断散落在 `renderNameCell()` 中。

## 非目标

- 不在本任务中细调图标颜色和视觉层次。
- 不在本任务中把图标复用到预览区、详情区或右键菜单。
