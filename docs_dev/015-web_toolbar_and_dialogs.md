# T15: 工具栏与基础操作弹窗

## 状态

- [x] 已完成
- 完成时间: 2026-03-31
- 验证方式: `cargo test --workspace`

## 目标

把上传、下载、新建目录、重命名、移动、删除、压缩、解压统一纳入工具栏和对话框体系，让操作入口一致。

## 依赖

- `014-web_file_table_and_selection.md`
- `006-file_mutation_ops.md`
- `007-file_download_relay.md`
- `008-file_upload_relay.md`
- `009-zip_unzip_tasks.md`

## 范围

- 顶部高频操作工具栏。
- 上传入口。
- 新建目录弹窗。
- 重命名弹窗。
- 移动弹窗。
- 删除确认弹窗。
- 压缩弹窗。
- 解压弹窗。

## 建议改动

- `web/static/app.js`
- `web/static/style.css`

建议抽象：

- `UploadDialog`
- `MkdirDialog`
- `RenameDialog`
- `MoveDialog`
- `DeleteConfirmDialog`
- `ZipDialog`
- `UnzipDialog`

## 关键要求

- 未选择、单选、多选时工具栏状态不同。
- 所有需要参数输入的操作都通过弹窗进行。
- 重命名只改名，不改父路径。
- 移动通过目标目录或目标路径输入完成。
- 删除确认要显示目标名称或数量。

## 交付物

- 一套统一的操作入口。
- 一组基础操作弹窗。
- 与现有 API 联通的操作流程。

## 验收标准

- 用户可以不依赖手工构造 API 请求完成全部基础操作。
- 每类操作都有明确成功与失败反馈。
- 操作入口与上下文状态一致。

## 非目标

- 不在本任务中实现分享或文件请求。
