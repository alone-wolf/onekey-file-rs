# 高级搜索权限受限路径跳过规划

## 1. 背景

当前高级搜索在递归遍历目录时使用 `walkdir::WalkDir`。当 macOS 未授予应用访问某些隐私目录的权限时，例如 `/Users/user/Music/Music`，遍历过程会返回权限错误。现有实现会把该错误直接转换为接口错误并中断整个搜索，导致用户无法得到其他可访问路径下的搜索结果。

## 2. 目标

- 高级搜索遇到单个权限受限路径时继续搜索其他路径；
- 保持起始目录本身不可访问或不存在时仍返回明确错误；
- 不改变高级搜索请求参数和响应结构；
- 覆盖权限受限子目录的回归测试；
- 完成默认代码与文档级静态审查并记录到 `docs_issue/`。

## 3. 范围

### 3.1 本次纳入

- 调整 `crates/agent/src/fs_ops.rs` 中高级搜索递归遍历的错误处理；
- 对 `WalkDir` 迭代阶段的权限错误执行跳过；
- 对单个条目构建 `FileEntry` 时发生的权限错误执行跳过；
- 增加最小单元测试验证权限受限子目录不会中断搜索；
- 更新 `docs_plan/`、`docs_design/`、`docs_dev/` 和 `docs_issue/` 闭环文档。

### 3.2 本次不纳入

- 不新增响应字段展示被跳过路径列表或跳过数量；
- 不改变普通文件列表、删除、移动、重命名、hash 等非搜索操作的权限错误语义；
- 不绕过 macOS 系统隐私权限或请求系统授权；
- 不修改前端高级搜索交互和结果展示。

## 4. 实施顺序

1. 梳理高级搜索请求从前端到 agent 的调用链与错误传播路径；
2. 在 `docs_plan/`、`docs_design/`、`docs_dev/` 沉淀范围、设计和开发任务；
3. 修改搜索遍历逻辑，将权限错误从“失败返回”调整为“跳过继续”；
4. 增加权限受限目录场景测试；
5. 运行针对 agent 的单元测试；
6. 执行默认静态 `code-review`，将结论写入 `docs_issue/`。

## 5. 依赖关系

- 依赖 `crates/agent/src/fs_ops.rs` 中 `search_paths` 与 `search_paths_blocking` 的现有实现；
- 依赖 `walkdir::WalkDir` 在无法进入目录时通过迭代项返回错误；
- 依赖 `map_io_error` 对 `std::io::ErrorKind::PermissionDenied` 的既有映射；
- 依赖 `tempfile` 开发依赖构建测试临时目录。

## 6. 风险与关注点

- 只应跳过遍历中遇到的权限受限子路径，不应吞掉起始目录校验错误；
- 非权限错误仍应返回失败，避免隐藏 I/O 损坏、路径异常或内部错误；
- 测试需要在 Unix 权限模型下稳定还原不可读目录，并在清理前恢复权限；
- 跳过不可访问路径后，`total` 和 `items` 只统计可访问且匹配的条目。

## 7. 验收口径

- 在递归高级搜索中，权限受限子目录不会导致整个搜索失败；
- 同一搜索仍能返回其他可访问目录中的匹配文件；
- 非权限类遍历错误仍保持失败语义；
- `cargo test -p onekey-files-agent fs_ops::tests::search_skips_permission_denied_subdirectories` 通过；
- agent lib 单元测试通过，若 full package cargo test 受 binary harness 阻塞则记录原因和替代验证；
- 完成默认静态 `code-review` 并保存到 `docs_issue/`。
