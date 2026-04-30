# T95-T98: Linux x86_64 交叉编译与发布任务包

## 状态

- [x] 已编写（2026-04-10）
- [x] 已完成（2026-04-10）
- 对应规划: `docs_plan/025-linux_x86_64_cross_compile_plan.md`
- 对应设计: `docs_design/026-linux_x86_64_cross_compile_design.md`
- 执行方式: 本文件包含一组顺序执行的子任务，默认按 `T95 -> T98` 推进

## 目标

基于 `docs_design/026-linux_x86_64_cross_compile_design.md`，为仓库补齐一个统一的 `Linux x86_64` 构建入口，使项目可以：

- 在原生 `Linux x86_64` 环境直接发布构建
- 在 `macOS` 等非目标平台通过容器化 Linux 环境构建
- 把最终产物统一收口到 `dist/linux-x86_64/`

## 依赖

- `docs_plan/025-linux_x86_64_cross_compile_plan.md`
- `docs_design/026-linux_x86_64_cross_compile_design.md`
- `README.md`
- `crates/server/build.rs`

## 范围

- Linux x86_64 构建脚本
- 前端产物前置校验
- 构建产物收口目录
- README 使用说明
- `.gitignore` 产物忽略

## 非范围

- 不修改 `server` / `agent` 业务逻辑
- 不新增复杂 CI 流水线
- 不在本轮自动执行 `web-ui` 构建
- 不顺带生成 Linux 服务管理脚本

## 统一约束

- `server` 的 `release` 构建前提保持不变，仍依赖已准备好的 `web/dist/`。
- 原生 `Linux x86_64` 环境优先走本机 `cargo`，不得强制要求 Docker。
- 非 `Linux x86_64` 环境必须避免继续使用宿主机的 `cc/ld` 去链接 GNU ELF 目标。
- Linux 产物必须统一收口到固定目录，避免用户手工到 `target/` 里查找。
- 如果实现过程中需要改变构建策略或产物清单，必须先同步 `docs_design/026-linux_x86_64_cross_compile_design.md`，再继续编码。

---

## T95: 新增 Linux x86_64 构建脚本骨架

### 状态

- [x] 已完成（2026-04-10）

### 目标

新增统一脚本入口，承接参数解析、主机识别与构建命令封装，避免让使用者手工拼接原生命令与 Docker 命令。

### 范围

- 新增 `scripts/build-linux-x86_64.sh`

### 实施步骤

1. 新建脚本并使用 `bash` shebang。
2. 加入：
   - `set -euo pipefail`
   - `--help`
   - `--dry-run`
3. 在脚本中解析仓库根目录。
4. 提供以下环境变量读取：
   - `ONEKEY_LINUX_X86_64_IMAGE`
   - `ONEKEY_LINUX_X86_64_OUTPUT_DIR`
   - `ONEKEY_LINUX_X86_64_TARGET`
5. 抽离统一的命令执行 helper，兼容真实执行与 dry-run。

### 验收标准

- 脚本可执行。
- `bash -n` 可以通过。
- `--help` 与 `--dry-run` 可正常使用。

### 完成说明

- 已新增 `scripts/build-linux-x86_64.sh`。
- 已接入 `--help` 与 `--dry-run`。
- 脚本已设置可执行权限并通过 `bash -n` 校验。

---

## T96: 接入双模式构建与产物收口

### 状态

- [x] 已完成（2026-04-10）

### 目标

在脚本骨架上接入：

- 原生 Linux 构建
- Docker 容器构建
- 构建产物复制

### 范围

- `scripts/build-linux-x86_64.sh`

### 实施步骤

1. 在脚本中判断是否为原生 `Linux x86_64`。
2. 原生环境执行：
   - `cargo build --locked --release --target x86_64-unknown-linux-gnu -p onekey-files-server -p onekey-files-agent`
3. 非原生环境执行：
   - `docker run --platform linux/amd64 ...`
   - 在容器内执行同一条 Cargo 构建命令
4. 构建完成后将以下文件复制到 `dist/linux-x86_64/`：
   - `onekey-files-server`
   - `onekey-files-agent`
   - `onekey-file-agent.example.yaml`
5. 输出完成提示和目标目录路径。

### 验收标准

- 两种模式的命令路径清晰可见。
- 成功后能在输出目录中看到统一收口的产物。
- 非原生模式不会再落回宿主机 `cc/ld`。

### 完成说明

- 已实现原生 `Linux x86_64` 与 Docker `linux/amd64` 双模式构建。
- 已统一输出 `onekey-files-server`、`onekey-files-agent` 与 `onekey-file-agent.example.yaml` 到 `dist/linux-x86_64/`。
- 已通过 Docker 实构验证产物为 `ELF 64-bit x86-64`。

---

## T97: 增加前置校验与文档说明

### 状态

- [x] 已完成（2026-04-10）

### 目标

补齐对 `web/dist/` 的 fail-fast 校验，并同步 README 与产物忽略规则，保证脚本可被其他开发者直接理解和使用。

### 范围

- `scripts/build-linux-x86_64.sh`
- `README.md`
- `.gitignore`

### 实施步骤

1. 在脚本开始前校验：
   - `web/dist/index.html`
   - `web/dist/app.js`
   - `web/dist/style.css`
2. 若缺失，给出明确提示先执行：
   - `cd web-ui && npm run build`
3. 在 `README.md` 中增加 Linux x86_64 构建说明：
   - 原生模式
   - Docker 模式
   - 输出目录
   - 可选环境变量
4. 在 `.gitignore` 中忽略 `dist/`。

### 验收标准

- 前端产物缺失时脚本会在构建前立即失败。
- README 能独立指导使用者完成 Linux x86_64 构建。
- 新产物目录不会污染 git 状态。

### 完成说明

- 已在脚本中前置校验 `web/dist/index.html`、`app.js`、`style.css`。
- 已在 `README.md` 中补充 Linux x86_64 构建说明、模式说明与环境变量示例。
- 已在 `.gitignore` 中忽略 `/dist`。

---

## T98: 验证与回归

### 状态

- [x] 已完成（2026-04-10）

### 目标

对脚本本身做最小验证，并在可用条件下验证实际构建链路。

### 范围

- `scripts/build-linux-x86_64.sh`
- `README.md`

### 实施步骤

1. 执行：
   - `bash -n scripts/build-linux-x86_64.sh`
2. 执行：
   - `./scripts/build-linux-x86_64.sh --dry-run`
3. 若当前环境允许 Docker 或具备原生 Linux 构建环境，再执行真实构建。
4. 核对 `dist/linux-x86_64/` 中的产物清单。
5. 记录本轮无法在当前环境完成的验证前提与原因。

### 验收标准

- 语法校验通过。
- dry-run 输出的构建路径与设计一致。
- 若真实构建未能在当前环境执行，必须在最终说明中明确写出原因，而不是省略。

### 完成说明

- 已执行 `bash -n scripts/build-linux-x86_64.sh`。
- 已执行 `./scripts/build-linux-x86_64.sh --dry-run`。
- 已使用 Docker 完成真实 Linux x86_64 构建，产物位于 `dist/linux-x86_64/`。
