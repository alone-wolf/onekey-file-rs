# Linux x86_64 交叉编译与发布设计

本文件基于 `docs_plan/025-linux_x86_64_cross_compile_plan.md`，用于定义本仓库面向 `Linux x86_64` 的统一构建方案。

本轮设计要解决的问题非常聚焦：

- `macOS` 主机直接交叉构建 `x86_64-unknown-linux-gnu` 时会在链接阶段失败
- 业务代码本身并不是主要阻塞点
- 仓库需要一个稳定、低侵入、可复用的 Linux x86_64 构建入口

## 1. 设计目标

### 1.1 主目标

- 为 `server` 与 `agent` 提供统一的 `Linux x86_64` 构建入口。
- 兼容原生 `Linux x86_64` 与非 `Linux x86_64` 两类开发环境。
- 输出固定位置的发布产物，便于验收与后续部署。

### 1.2 可用性目标

- 原生 `Linux x86_64` 环境不应被迫走容器。
- `macOS` 等非目标平台主机不需要额外手工拼接复杂命令。
- 出错时能快速定位是：
  - 前端产物缺失
  - Docker 不可用
  - Rust 构建失败
  - 产物复制失败

### 1.3 兼容性目标

- 保持现有 crate 名称与二进制名称不变：
  - `onekey-files-server`
  - `onekey-files-agent`
- 保持 `server` 发布构建嵌入 `web/dist/` 的行为不变。
- 不修改现有业务代码路径与运行时协议。

## 2. 设计边界

### 2.1 本轮保持不变

- `Cargo.toml` 中的 workspace / crate 结构
- `server` 与 `agent` 的业务实现
- `web-ui` 产物命名约定
- 当前 `release` 构建依赖 `web/dist/` 的前提

### 2.2 本轮需要改变

- 新增仓库级 Linux x86_64 构建脚本
- 新增输出目录约定
- 新增 README 使用说明
- 补充文档索引与交付说明

## 3. 核心设计结论

### 3.1 不在仓库内硬编码全局 target linker

本轮不建议直接新增类似：

- `.cargo/config.toml` 中为 `x86_64-unknown-linux-gnu` 固定 linker

原因：

- `macOS` 上即使改为 `rust-lld`，仍缺少 `glibc` 相关系统库
- 原生 Linux 环境本来可以直接使用宿主工具链
- 把目标 linker 写死在仓库里，会把不同宿主机的能力差异强行耦合到同一配置

换句话说，本轮问题不适合用一个静态 linker 配置“拍平”。

### 3.2 采用“统一脚本 + 双模式构建”方案

新增：

- `scripts/build-linux-x86_64.sh`

作为 Linux x86_64 构建唯一入口。

脚本内部自动分流：

1. **Native 模式**
   - 当宿主机是 `Linux x86_64`
   - 直接执行本机 `cargo build --locked --release --target x86_64-unknown-linux-gnu`
2. **Docker 模式**
   - 当宿主机不是 `Linux x86_64`
   - 使用 `docker run --platform linux/amd64` 启动 Linux 容器进行构建

这样可以同时满足：

- Linux 主机不退化
- `macOS` 主机不再误用本机 `ld`

### 3.3 Docker 模式只承担“提供 Linux 构建宿主”的职责

容器模式的核心价值是：

- 让 `cargo` 在真正的 Linux 用户态环境中完成最终链接

而不是：

- 改造业务构建逻辑
- 自动负责前端打包
- 自动生成复杂发布包

因此容器中的命令保持最小化：

- 仅执行 Rust `release` 构建
- 目标锁定为 `x86_64-unknown-linux-gnu`

### 3.4 `web/dist/` 关键文件由脚本前置校验

因为 `server` 的 `release` 构建依赖：

- `web/dist/index.html`
- `web/dist/app.js`
- `web/dist/style.css`

所以脚本在任何构建动作前都要先做校验。

若缺失，应直接失败并提示：

```bash
cd web-ui
npm run build
```

这样可以把错误停在最靠前的位置。

### 3.5 产物统一收口到 `dist/linux-x86_64/`

构建成功后，脚本统一复制以下内容到：

- `dist/linux-x86_64/`

建议包含：

- `onekey-files-server`
- `onekey-files-agent`
- `onekey-file-agent.example.yaml`

这样做的收益：

- 一眼就能看到 Linux 目标产物
- 不必让使用者手动去 `target/x86_64-unknown-linux-gnu/release/` 找文件
- 便于后续 CI 或分发脚本继续消费

### 3.6 默认允许通过环境变量覆盖容器镜像和输出目录

为了兼顾本地使用与后续 CI 固定版本，本轮设计允许脚本读取：

- `ONEKEY_LINUX_X86_64_IMAGE`
  - Docker 模式使用的镜像，默认给出一个通用值
- `ONEKEY_LINUX_X86_64_OUTPUT_DIR`
  - 产物输出目录，默认 `dist/linux-x86_64`
- `ONEKEY_LINUX_X86_64_TARGET`
  - 目标 triple，默认 `x86_64-unknown-linux-gnu`

设计意图是：

- 默认情况下开箱即用
- 需要更强可控性时，也可由外部环境覆盖

## 4. 脚本设计

## 4.1 命令行接口

脚本提供最小 CLI：

- `--dry-run`
  - 只打印将要执行的关键命令，不真正执行构建
- `-h` / `--help`
  - 打印说明

不引入更复杂的子命令体系，避免本轮过度设计。

## 4.2 主流程

脚本流程建议固定为：

1. 解析参数与环境变量
2. 解析仓库根目录
3. 校验 `web/dist/` 关键文件
4. 判断当前主机是否为 `Linux x86_64`
5. 选择：
   - 原生构建
   - Docker 构建
6. 构建完成后复制产物到输出目录
7. 打印输出目录与完成提示

## 4.3 Native 模式

触发条件：

- `uname -s` 为 `Linux`
- `uname -m` 为 `x86_64`

执行命令：

```bash
cargo build --locked --release --target x86_64-unknown-linux-gnu -p onekey-files-server -p onekey-files-agent
```

设计理由：

- 这是最短路径
- 不增加容器依赖
- 与最终 Linux 运行环境最贴近

## 4.4 Docker 模式

触发条件：

- 不满足 Native 模式条件

执行思路：

- 使用 `docker run --rm --platform linux/amd64`
- 挂载仓库目录到容器内
- 在容器内执行相同的 Cargo 构建命令

建议额外处理：

- 传递 `uid:gid`
  - 减少生成 root-owned 文件的概率
- 设置临时 `CARGO_HOME`
  - 避免对容器内默认目录写权限产生额外依赖

## 4.5 产物复制策略

源目录：

- `target/x86_64-unknown-linux-gnu/release/`

目标目录：

- `dist/linux-x86_64/`

复制策略：

- 二进制使用可执行权限复制
- 配置示例使用普通只读文件权限复制
- 输出目录不存在时自动创建

## 4.6 失败语义

脚本失败时优先给出明确错误语义：

- 缺少 `web/dist` 关键文件
- Docker 不存在
- 构建命令失败
- 找不到构建产物

不做静默跳过，不做模糊的“部分成功”。

## 5. 不采用的方案

### 5.1 不直接在 `macOS` 上硬配 `x86_64-unknown-linux-gnu` linker

原因：

- 只能解决“调用哪个 linker”问题
- 不能自动补齐 `glibc` 运行时库
- 仍然容易遇到系统库缺失与宿主环境不一致问题

### 5.2 不强依赖新增全局 Rust target / 全局工具安装

原因：

- 会扩大使用成本
- 偏离“仓库内即可复用”的目标
- 对当前问题来说收益不如容器构建直接

### 5.3 不在本轮自动构建前端

原因：

- `web-ui` 需要 Node.js 环境
- 自动联动会让脚本边界变大
- 当前仓库已经有明确前端构建约定

因此本轮脚本只负责：

- 检查前端产物是否存在
- 不负责替用户执行 `npm run build`

## 6. 验证策略

最小验证分两层：

1. 脚本层验证
   - `bash -n scripts/build-linux-x86_64.sh`
   - `./scripts/build-linux-x86_64.sh --dry-run`
2. 构建层验证
   - 在具备 Docker 或原生 Linux 环境时，实际执行脚本
   - 确认 `dist/linux-x86_64/` 中产物完整

## 7. 验收标准

- 新增的 Linux x86_64 构建入口脚本具备可执行权限与帮助说明。
- `README.md` 明确说明何时走原生模式、何时走 Docker 模式。
- `web/dist/` 缺失时脚本会 fail-fast。
- 构建成功后，`dist/linux-x86_64/` 中至少包含：
  - `onekey-files-server`
  - `onekey-files-agent`
  - `onekey-file-agent.example.yaml`
- 现有业务代码与 crate 结构不因本轮构建支持而发生额外耦合。
