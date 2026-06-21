# 单一事实源 (Single Source of Truth)

本文是项目里"什么放在哪里"的最终裁决。每个事实只在一份 lane 文档中定义，其他文档只通过 ID 引用。

> v2 / 流转为中心：制品内容随项目自由，制品之间怎么「流转」(trace) 才是核心资产。SSoT 不再约束单个制品的内部格式，只裁决「哪个事实归哪条 lane」。

## 核心立场

```text
一个事实，一个归属；
下游延伸，不复制；
引用 ID，不引用段落；
重复就是不一致风险。
```

四条铁律：

1. **一处定义**：每个事实只有一份主笔 lane 文档。
2. **ID 引用**：其他文档引用主笔文档里的稳定 ID（`REQ-*` / `ACC-*` / `ARCH-*` / `ADR-*` 等）。
3. **延伸不重复**：下游可以增加自己阶段的新事实，不能复述上游事实。
4. **职责单一**：每条 lane 只回答一个核心问题。

## 事实归属表（4 条 lane）

新模型用 4 条 lane 文档取代旧的 19 制品。每条 lane 收成「整体 Markdown 文档」，可读优先；几乎不写 entity-yaml，只在文件顶部 frontmatter 用少量 yaml 承载 `trace`。文档内的 ID 用 `###` 标题或加粗承载。

### 产品 lane（PD）

主笔文件 `prd.md`（整体 PRD），按固定章节承载所有产品事实：

| 事实 | 主笔位置 | ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 背景与目标 | `prd.md` 1 背景与目标 | `VISION-* / GOAL-*` | 全部下游引用，不重述业务背景 |
| 用户与场景 | `prd.md` 2 用户与场景 | `PERSONA-* / SCEN-*` | architecture / dev / test 引用，不重写 |
| 功能需求 | `prd.md` 3 功能需求（含优先级 + 「验收→ACC-」） | `REQ-FN-* / REQ-SEC-*` | architecture / dev / test 引用，不重写 |
| 非功能需求 | `prd.md` 4 非功能（表格） | `REQ-NFR-*` | architecture / test 引用，不复制数字 |
| 验收门禁 | `prd.md` 5 验收门禁（←REQ，可断言判据 + 例） | `ACC-*` | dev / spec / test 引用，不自造标准 |
| 术语定义 | `prd.md` 6 术语 | `GLOSS-*` | 全部文档引用，不重复解释 |
| 上线灰度 / 监控 / 回滚 | `prd.md` 7 上线 | `ROLL-* / ALERT-* / SOP-*` | architecture / test 引用，不复写 |
| 前端原型工程 | `prototype/`（一个完整 html/react/vue 工程） | 由 `prd.md` frontmatter `prototype:` 字段指向 | 评审 / 开发参照，不在 prd 正文重抄交互 |

### 架构 lane（arch）

主笔文件 `architecture.md`：

| 事实 | 主笔位置 | ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 系统分层 / 跨服务集成拓扑 / 关键边界 | `architecture.md` | `ARCH-*` | dev 引用，不重画全局架构 |
| 关键技术决策（Context-Options-Decision-Consequences） | `architecture.md` | `ADR-*` | dev / spec / 任务引用，不重复取舍过程 |
| 全局降级 / 安全 / 可观测 | `architecture.md` | `ARCH-*` | dev / test 引用，不重定义 |

架构 lane 引用上游 `REQ-*` / `ACC-*`，不重写需求内容。

### 开发 lane（dev）

主笔文件 `dev.md` + 每个能力一份 `specs/<capability>/spec.md`：

| 事实 | 主笔位置 | 引用 ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 实现方案（引上游 ID 不重写） | `dev.md` 1 方案 | 上游 `REQ-*` / `ACC-*` / `ARCH-*` / `ADR-*` | spec / test 消费 |
| 内部设计（mermaid 数据流 + 关键决策，引 ARCH/ADR） | `dev.md` 2 内部设计 | 章节标题 + 上游 trace | spec / 代码消费 |
| 实施任务 | `dev.md` 3 任务（`- [ ]`） | checkbox / 任务行 | `/opsx:apply` 跟踪 |
| 对外行为契约（delta） | `specs/<cap>/spec.md` | `## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN | test 引用 |

`specs/<cap>/spec.md` 每条 scenario 都 trace 到 `REQ-*` / `ACC-*`，且含 happy + fallback 两类路径。

### 测试 lane（test）

主笔文件 `test.md`：

| 事实 | 主笔位置 | ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 测试用例 | `test.md` 1 测试用例（`### TC-*`，引 `ACC-*` / scenario） | `TC-*` | 证据对账引用 |
| 测试证据 | `test.md` 2 证据（`ACC↔TC` 对账表 pass / 实测值） | 对账行 | archive 与验收报告引用 |

## Lane 职责表

| Lane 文档 | 唯一回答的问题 | 严禁写 |
| :--- | :--- | :--- |
| `prd.md` | 为什么做、给谁、做什么功能、什么算达标、术语、怎么上线 | 跨 capability 架构方案、ADR 取舍、内部实现细节、行为契约 GIVEN/WHEN/THEN |
| `prototype/` | 产品长什么样、怎么交互（可运行原型） | 后端架构、表结构、API 字段 |
| `architecture.md` | 系统怎么分层、跨服务怎么集成、关键决策为什么这么选 | 需求目标、capability 内部实现、测试步骤 |
| `dev.md` | 单个 change 怎么实现、内部怎么设计、要做哪些任务 | 系统级架构、需求目标重述、行为契约 |
| `specs/<cap>/spec.md` | capability 对外行为契约 | 业务背景、架构选型、任务清单 |
| `test.md` | 怎么测、实际跑了什么、结果如何 | 验收标准重述、需求改写 |

## 易混边界

### `prd.md` 需求段 vs `architecture.md`

| 维度 | `prd.md`（功能需求 / 非功能 / 验收） | `architecture.md` |
| :--- | :--- | :--- |
| 视角 | 业务/产品：要实现哪些功能、什么算达标 | 系统级：跨 capability 怎么分层、怎么集成 |
| 颗粒度 | 单条功能能力 / 验收判据 | 系统边界 / 集成拓扑 / 决策 |
| 内容 | `VISION/GOAL/PERSONA/SCEN/REQ-*/ACC-*/GLOSS` | `ARCH-* / ADR-*` |
| 谁先写 | 先 | 后（引用 prd 的 `REQ-*` / `ACC-*`） |

判断口诀：
- "做这个功能、什么算达标"的事实，归 `prd.md`。
- "系统怎么分层、跨服务怎么调、关键取舍为什么这么定"，归 `architecture.md`。

### `architecture.md` vs `dev.md` vs `specs/<cap>/spec.md`

| 维度 | `architecture.md` | `dev.md` | `specs/<cap>/spec.md` |
| :--- | :--- | :--- | :--- |
| 视角 | 系统级（跨 capability） | capability 内部实现 | capability 对外行为契约 |
| 内容 | 系统分层、集成拓扑、`ARCH-*` / `ADR-*`、全局降级 / 安全 / 可观测 | 方案（引上游 ID）、内部 mermaid 数据流 + 关键决策、`- [ ]` 任务 | `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN |
| 主笔 | 架构师 | 开发 | 开发 |

判断口诀：
- "系统怎么分层、跨系统怎么集成、关键决策为什么"，归 `architecture.md`。
- "单个 change 内部怎么实现、要做哪些任务"，归 `dev.md`。
- "这个 capability 对外承诺什么行为（含 fallback）"，归 `specs/<cap>/spec.md`。

### `prd.md` 验收门禁 ACC-* vs `prd.md` 上线段 ROLL/ALERT-*

| 维度 | `prd.md` 5 验收门禁 `ACC-*` | `prd.md` 7 上线 `ROLL-* / ALERT-*` |
| :--- | :--- | :--- |
| 装什么 | 上线前必过的门禁（功能 + 性能 + 准确率 + fallback） | 上线灰度策略、上线后埋点与告警阈值 |
| 时机 | 上线前必过 | 上线及上线后持续监督 |

判断口诀：
- 上线前必须达标的判据，归 `ACC-*`。
- 上线后持续监督的埋点与阈值，归 `ROLL-*` / `ALERT-*`。

### `prd.md` 验收门禁 ACC-* vs `test.md` 测试用例 TC-*

| 维度 | `prd.md` `ACC-*` | `test.md` `TC-*` |
| :--- | :--- | :--- |
| 视角 | PD：什么算通过 | 测试：怎样验证 |
| 内容 | 断言判据、目标值、样例 | 前置条件、步骤、数据、预期、执行方式 |
| 下游关系 | 验收事实源 | 引用 `ACC-*` / scenario 后设计测试 |

判断口诀：
- "什么算达标"，归 `prd.md` 的 `ACC-*`。
- "怎样验证它达标了"，归 `test.md` 的 `TC-*`。

## 禁止重复清单

```text
[ ] prd.md 不出现跨 capability 架构方案、ADR 取舍过程、内部实现细节、行为契约 GIVEN/WHEN/THEN。
[ ] prd.md 6 术语是术语唯一事实源，其它文档只引用 GLOSS-*。
[ ] prd.md 4 非功能是唯一非功能目标值来源，架构层不重写目标值。
[ ] prd.md 5 验收门禁只写断言判据、样例、验证方法，不复述需求正文。
[ ] prototype/ 不承载后端架构、表结构、API 字段。
[ ] architecture.md 不写 capability 内部实现，不重述需求目标。
[ ] architecture.md 是 ARCH-*/ADR-* 唯一事实源，dev 不重写共享接口和全局决策。
[ ] dev.md 不复述需求和架构，只引用上游 ID（REQ-*/ACC-*/ARCH-*/ADR-*）。
[ ] specs/<cap>/spec.md 不写业务背景，只写行为契约（含 happy + fallback）。
[ ] test.md 不重写 ACC-* 判据，不修改通过标准。
```

## 引用语法规范

下游在文件顶部 frontmatter 用 `trace.upstream`，以工作区根相对全路径指向上游文件；正文引用上游 ID，不重写上游内容。

```yaml
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pd/prd.md       # 引 VISION-001 / REQ-FN-NLP-001 / ACC-NLP-LATENCY / GLOSS-*
    - openspec/changes/nlp-command-intake-arch/architecture.md  # 引 ARCH-010 / ADR-001
```

正文引用对应 ID（`VISION-001` / `REQ-FN-NLP-001` / `ACC-NLP-LATENCY` / `ARCH-010` / `ADR-001` 等）。

不允许：

```text
"参考前面需求"
"按架构师讨论的方案"
"和之前实现一致"
```

## 分档（change-type）= lane 级开关

SSoT 的归属不变，但每次 change 按分档决定**启用哪几条 lane**（取代旧「19 制品 × 5 档」矩阵）：

| 档 | 启用的 lane 文档 |
| :--- | :--- |
| xs | 仅 `dev.md` |
| s | `prd.md` + `dev.md`+`spec` + `test.md`（原型选填） |
| tech | `architecture.md` + `dev.md`+`spec` + `test.md`（无 PD） |
| m | 全 lane（`prd.md`+原型 + `architecture.md` + `dev.md`+`spec` + `test.md`） |
| l | 同 m，校验最严 |

分档决策树（是否改外部行为 / 跨业务线 / 跨子模块 / 1 天内…）与升降档规则保留，见[敏捷分档](agile-tiers.md)。

## 校验：flow 模式

`config.yaml` 设 `aiko.validation.mode: flow`：从宽校验，只守「制品齐全 + trace 闭环 + 场景质量 + 顺序」，不卡单个制品的内部格式。

- **关掉**格式类校验器（entity-schema / perf-budget 等）。
- **保留**流转类校验器：
  - matrix（按分档检查该启用的 lane 文档齐全）
  - trace 引用闭环（`trace.upstream` 可机器解析、ID 存在）
  - scenario-quality（`specs/<cap>/spec.md` 场景质量，含 fallback）
  - coverage（`ACC-*` ↔ `TC-*` 覆盖）
  - 顺序（PD → arch → dev → test）

## 归档晋升

`openspec archive --group <feat>` → PD / arch / dev / test 一起 merge 进 `openspec/specs/` 基线，并把本次 change 移入 `changes/archive/`。

## Review Checklist

```text
[ ] 每条 lane 只回答自己的核心问题。
[ ] 上游事实只通过 ID 引用，不复述。
[ ] 下游有真实延伸，而不是复述。
[ ] trace.upstream 用工作区根相对全路径，可机器解析。
[ ] approved ID 未被重命名。
[ ] 所有 AI 能力都有可测试的手动降级路径（ACC-*-FALLBACK + spec fallback scenario）。
[ ] 声明"不调用公网 LLM/API/SaaS"，数据不出企业内网。
[ ] 性能预算达标；中文实体 UTF-8 NFC。
```

> 硬约束（来自 [AGENTS.md](../AGENTS.md)，任何标准都保留、勿删）：中文优先；AI 必须有手动降级；不调公网 LLM/API/SaaS；数据不出企业内网；性能预算；中文实体 UTF-8 NFC。

## 相关文档

- [总纲 + 全集术语表](master-design.md)
- [敏捷分档](agile-tiers.md)
- [Validator 目录](validator-catalog.md)
- 项目宪法：[../AGENTS.md](../AGENTS.md)
