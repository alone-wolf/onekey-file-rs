# 资源池长期规划

本文件用于整理“资源池”概念的长期规划。

这里的核心想法是：

- 把整个系统抽象成一个统一的虚拟根 `/`
- 把每个 `agent` 视为这个根下的一个 `entity`
- 让 Web 文件管理器逐步从“先选 agent，再浏览目录”演进为“先进入资源池，再进入资源实体”

这个模型更接近 Windows 文件管理器中的“此电脑 / 磁盘”概念，也更适合未来扩展成真正的多资源系统。

## 目标

资源池规划主要解决以下问题：

- 给多 agent 场景提供统一的顶层入口。
- 避免 Web 端长期依赖“先切换 agent，再看该 agent 文件”的固定交互。
- 为未来接入更多资源类型保留统一模型。
- 为跨资源操作、统一导航和虚拟路径体系提供演进空间。

## 核心概念

### 1. 资源池

- 资源池是整个系统的虚拟根 `/`
- 用户在 Web 中进入文件管理器时，默认先进入资源池
- 资源池下不直接放真实文件，而是放一组资源实体

### 2. 资源实体 entity

- 当前阶段每个 `agent` 就是一个 `entity`
- `entity` 类似 Windows 文件管理器中的一个硬盘或设备
- `entity` 下继续暴露该 agent 的一个或多个根资源

### 3. 根资源 root

- `agent` 当前配置的 `root_dirs` 可以被抽象为 `entity` 下的根资源
- 每个根资源可以有：
  - `label`
  - `source_path`
  - `virtual_path`
  - `readonly`

## 推荐层级模型

建议的虚拟结构：

```text
/
  agent-01/
    home/
    work/
  agent-02/
    data/
    logs/
```

语义说明：

- `/`
  - 资源池根
- `/agent-01`
  - 一个资源实体
- `/agent-01/home`
  - 这个实体下暴露的一个根资源
- 其后才是具体目录和文件

如果后续要增强可读性，也可以允许 `entity` 与 `root` 使用展示名称：

```text
/
  Office-Mac/
    Home/
    Projects/
  Lab-Linux/
    Data/
    Logs/
```

## 为什么值得长期规划

### 1. 统一入口

当前模型更偏向：

- 先选 agent
- 再浏览该 agent 目录

资源池模型则变成：

- 先进入虚拟根 `/`
- 再进入某个 entity
- 再进入其具体资源

这样整个系统会更像一个真正的文件管理器，而不是多个独立 agent 页面拼起来的集合。

### 2. 更容易扩展资源类型

当前阶段 `entity` 先等价于 `agent` 即可。

未来如果要扩展，也可以自然接入：

- 本地 server 存储
- NAS 共享
- S3 bucket
- 对象存储目录映射
- 其他远程资源节点

届时 Web 和 server 不需要推翻交互模型，只需要在资源池下增加新的 entity 类型。

### 3. 更适合统一导航

资源池模型可以让 Web 顶层导航和面包屑都变成统一的虚拟路径系统，例如：

- `/`
- `/agent-01`
- `/agent-01/home`
- `/agent-01/home/docs`

这样后续不论是页面导航、书签、最近访问，还是浏览器历史绑定，都会更自然。

### 4. 更利于跨资源操作规划

当系统未来要支持跨 agent 或跨资源复制、同步、归档时，资源池会比“独立 agent 视图”更容易扩展。

需要注意的是：

- 跨 entity 的 `rename` 或原子 `move` 不应默认承诺
- 更合理的长期方案通常是：
  - 复制
  - 校验
  - 删除源文件
  - 作为异步任务执行

## 路径模型建议

长期建议区分两类路径：

### 1. virtual_path

- 面向 Web、导航、URL、统一 API
- 示例：
  - `/agent-01/home/docs/a.txt`

### 2. source_path

- 面向 agent 本地执行
- 示例：
  - `/Users/wolf/docs/a.txt`

建议不要让 Web 长期直接把真实文件系统路径当成主路径模型。

更合适的映射关系是：

```text
virtual_path
  -> entity_id + root_id + relative_path
  -> source_path
```

## 数据模型建议

长期建议抽象出以下对象：

### 1. ResourcePool

- 全局唯一
- 表示虚拟根 `/`

### 2. ResourceEntity

- `entity_id`
- `entity_type`
- `display_name`
- `status`
- `capabilities`
- `roots`

当前阶段：

- `entity_type = agent`

### 3. ResourceRoot

- `root_id`
- `label`
- `entity_id`
- `source_path`
- `virtual_path`
- `readonly`

示例：

```json
{
  "entity_id": "agent-01",
  "entity_type": "agent",
  "display_name": "Office Mac",
  "status": "online",
  "roots": [
    {
      "root_id": "home",
      "label": "Home",
      "source_path": "/Users/wolf",
      "virtual_path": "/agent-01/home",
      "readonly": false
    }
  ]
}
```

## Web 交互演进建议

长期建议把当前页面交互逐步演进为：

### 1. 默认进入资源池 `/`

- 页面初始不是直接进入某个 agent 根目录
- 而是先展示资源池中的全部 entity

### 2. 左侧导航树顶层是资源池

- 顶层显示 `/`
- `/` 下显示所有 entity
- entity 下显示各自 root

### 3. agent 列表逐步收敛为资源实体视图

当前的 agent 列表可以逐步演进为：

- 资源实体列表
- 设备 / 磁盘式展示
- 带状态、能力、最近在线时间等信息

## API 方向建议

长期建议把 API 从“agent 直连语义”逐步演进为“resource 语义”。

当前接口更偏向：

- `/api/agents/{agent_id}/files`
- `/api/agents/{agent_id}/file/stat`

长期方向可以考虑：

- `/api/resources/tree?path=/`
- `/api/resources/list?path=/agent-01/home/docs`
- `/api/resources/stat?path=/agent-01/home/a.txt`
- `/api/resources/mkdir`
- `/api/resources/move`
- `/api/resources/delete`

server 收到 `virtual_path` 后，再映射到具体 entity 和 source path。

## 当前阶段不建议立即做的部分

虽然资源池值得长期规划，但当前不建议立即全面切换，原因包括：

- 现有 API 与 agent 执行模型仍然以真实路径和 `agent_id` 为中心。
- Web 端刚完成基础文件管理器改版，过早切换顶层导航会增加重构成本。
- 跨 entity 操作、统一虚拟路径解析、错误语义和任务模型都还需要额外设计。

因此更合理的方式是：

- 先把资源池作为长期规划概念沉淀
- 后续单独立项设计 server 的资源抽象层
- 再逐步把 Web 从 agent 视图迁移到资源池视图

## 长期阶段建议

建议未来按以下阶段推进：

### 阶段 1

- 维持现有 agent 直连模型
- 在设计和数据模型中引入资源池概念

### 阶段 2

- server 增加资源实体与虚拟路径抽象层
- Web 顶层导航开始支持资源池入口 `/`

### 阶段 3

- 文件操作逐步转成 resource API
- agent API 成为 server 内部实现细节

### 阶段 4

- 引入非 agent 类型的 entity
- 实现真正的多资源统一视图

## 结论

“资源池”适合作为项目的长期架构方向：

- `/` 是统一虚拟根
- 每个 `agent` 是一个 `entity`
- `root_dirs` 是 entity 下的根资源

这个模型不会改变当前项目的核心价值，但会让多 agent 场景、统一导航、虚拟路径体系以及未来多资源扩展更自然，也更像成熟文件管理器的演进方向。
