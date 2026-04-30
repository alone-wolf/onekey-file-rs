# T106: 高级搜索权限受限路径跳过任务包

## 状态

- [x] 已完成
- 创建时间：2026-04-16
- 完成时间：2026-04-16
- 对应规划：`docs_plan/044-advanced_search_permission_skip_plan.md`
- 对应设计：`docs_design/045-advanced_search_permission_skip_design.md`
- 验证方式：
  - `cargo test -p onekey-files-agent fs_ops::tests::search_skips_permission_denied_subdirectories`
  - `target/debug/deps/onekey_files_agent-1f93eaa531f9691f --nocapture`
  - `cargo fmt --check`

## 目标

修复高级搜索遇到 macOS 未授权路径时中断的问题，使递归搜索跳过权限受限子路径并继续返回其他可访问路径的匹配结果。

## 前置依赖

- `crates/agent/src/fs_ops.rs`
- `crates/common/src/task.rs`
- `walkdir::WalkDir`
- `tempfile`

## 交付物

- 高级搜索遍历阶段权限错误跳过逻辑；
- 条目元数据读取阶段权限错误跳过逻辑；
- 权限受限子目录回归测试；
- agent 测试执行记录；
- 默认静态审查记录。

## 建议改动文件

- `crates/agent/src/fs_ops.rs`
- `docs_dev/106-advanced_search_permission_skip_task_pack.md`
- `docs_issue/022-advanced_search_permission_skip_code_review.md`

## 实施步骤

1. 为 `WalkDir` 迭代错误增加权限错误识别函数；
2. 在遍历循环中遇到权限错误时 `continue`；
3. 在 `file_entry_blocking` 返回权限错误时 `continue`；
4. 保持其他错误通过 `ApiError` 返回；
5. 增加 Unix 权限受限子目录测试；
6. 执行最小测试和 agent 包测试；
7. 完成默认 `code-review` 并记录结论。

## 联调要点

- 在 macOS 未授权目录下搜索时，确认不会因单个隐私目录失败而中断；
- 在普通权限目录下搜索时，确认筛选、排序、limit 和 truncated 行为不变；
- 在根路径不可访问时，确认仍返回明确权限错误；
- 在隐藏文件过滤启用时，确认 `filter_entry` 行为不受影响。

## 验收标准

- 高级搜索递归遍历遇到权限受限子目录时继续执行；
- 可访问路径中的匹配文件仍正常返回；
- 权限错误不会错误计入 `total`；
- 非权限错误不被静默吞掉；
- `cargo test -p onekey-files-agent fs_ops::tests::search_skips_permission_denied_subdirectories` 通过；
- agent lib 单元测试通过，若 full package cargo test 受 binary harness 阻塞则记录原因和替代验证；
- 完成默认 `code-review` 并将结论保存到 `docs_issue/`。

## 完成说明

- `crates/agent/src/fs_ops.rs` 已在 `WalkDir` 迭代阶段识别 `PermissionDenied` 并跳过当前不可访问路径。
- `crates/agent/src/fs_ops.rs` 已在构建单个 `FileEntry` 时跳过权限受限条目，其他错误仍保持失败返回。
- 已增加 Unix 权限受限子目录回归测试，验证不可访问子目录不会中断递归搜索，且其他可访问匹配文件正常返回。
- `cargo fmt --check` 已通过。
- `cargo test -p onekey-files-agent fs_ops::tests::search_skips_permission_denied_subdirectories` 已通过目标 lib 测试项，但该 cargo 命令随后卡在既有 `src/main.rs` binary harness；改用已编译 lib 测试二进制完成受影响范围验证。
- `target/debug/deps/onekey_files_agent-1f93eaa531f9691f --nocapture` 已通过，覆盖 agent lib 当前 12 个单元测试。
