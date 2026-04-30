# 高级搜索权限受限路径跳过设计

## 1. 设计目标

本设计用于修复高级搜索在 macOS 隐私权限受限路径上中断的问题。目标是在保持接口兼容的前提下，让搜索遍历对单个权限错误具备容错能力，同时保留起始目录校验与非权限错误的失败语义。

## 2. 现状分析

高级搜索入口 `search_paths` 会先通过 `ensure_allowed_path` 和 `fs::metadata` 校验 `base_path`。校验通过后，实际递归遍历在 `search_paths_blocking` 中执行：

- `WalkDir::new(&base_path)` 负责目录遍历；
- `for entry in walker` 对每个结果执行 `entry.map_err(...) ?`；
- `file_entry_blocking(entry.path().to_path_buf())?` 读取条目元数据；
- 任一错误都会通过 `?` 立即返回，导致整个搜索失败。

macOS 隐私目录未授权时，进入子目录可能触发 `PermissionDenied`。该错误只影响当前路径，不代表整个搜索请求无效，因此不应中断全部结果收集。

## 3. 设计方案

### 3.1 起始目录错误保持失败

`search_paths` 中对 `base_path` 的校验保持不变：

- 起始目录不在允许根目录内仍返回 `InvalidPath`；
- 起始目录不存在仍返回 `FileNotFound`；
- 起始目录本身不可访问仍返回 `PermissionDenied`；
- 起始路径不是目录仍返回 `NotADirectory`。

这样可以确保用户选择的搜索根路径仍有明确反馈，不会把根路径级错误伪装成空结果。

### 3.2 遍历阶段权限错误跳过

在 `search_paths_blocking` 中将 `WalkDir` 迭代错误拆分处理：

- 如果迭代错误对应 `std::io::ErrorKind::PermissionDenied`，跳过该错误并继续后续遍历；
- 如果迭代错误不是权限错误，继续转换为 `InternalError` 返回；
- 不新增接口字段，保持 `FileSearchResponse` 结构兼容。

`walkdir` 在无法读取目录时会返回错误项并阻止进入该目录的子树，继续迭代可让其他兄弟目录继续被搜索。

### 3.3 条目元数据权限错误跳过

`WalkDir` 返回路径后，`file_entry_blocking` 仍可能在读取 `symlink_metadata` 时失败。处理策略为：

- `PermissionDenied` 时跳过当前条目；
- 其他错误继续返回失败；
- 只有成功构建 `FileEntry` 的条目参与过滤、计数和结果收集。

这能覆盖目录遍历与条目元数据读取两个权限错误入口。

## 4. 方案取舍

- 不新增 `skipped_paths` 或 `skipped_count`：本次目标是修复中断，避免改变 API、前端类型和展示逻辑。
- 不吞掉所有 I/O 错误：只跳过权限受限路径，避免把磁盘错误、内部异常或非预期错误静默隐藏。
- 不在前端特殊处理：错误发生在 agent 本地遍历阶段，后端容错能同时覆盖 Web UI 和协议调用方。
- 不对列表接口套用同样策略：普通列表请求以单个目录为目标，权限错误应直接反馈给用户。

## 5. 验收标准

- 递归搜索中遇到权限受限子目录时，请求成功返回；
- 返回结果包含其他可访问目录中的匹配文件；
- 权限受限目录内文件不参与 `total` 和 `items` 统计；
- 起始目录本身权限不足时仍返回 `PermissionDenied`；
- 非权限类遍历或元数据错误仍保留失败语义；
- agent 单元测试覆盖权限受限子目录跳过场景并通过。
