# 单一事实源 (Single Source of Truth)

本文是项目里"什么放在哪里"的最终裁决。每个事实只在一个制品中定义，其他制品只通过 ID 引用。

## 核心立场

```text
一个事实，一个归属；
下游延伸，不复制；
引用 ID，不引用段落；
重复就是不一致风险。
```

四条铁律：

1. **一处定义**：每个事实只有一个主笔制品。
2. **ID 引用**：其他制品引用主笔制品的稳定 ID。
3. **延伸不重复**：下游可以增加自己阶段的新事实，不能复述上游事实。
4. **职责单一**：每个制品只回答一个核心问题。

## 事实归属表（19 个标准制品）

### PM 需求层（10 个）

| 事实 | 主笔制品 | 引用 ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 问题陈述 / 目标 / 用户 / 范围 / 里程碑 | `vision.md` | `VISION-* / GOAL-* / PERSONA-* / SCOPE-* / MILE-*` | 其它 PM 制品引用，下游不重述业务背景 |
| 用户场景 + 用户故事 | `stories.md` | `SCEN-* / STORY-*` | requirements 引用，不重写 |
| 系统功能能力 | `requirements.md` | `REQ-FN/ALG/SEC/DOC-*` | 架构 / 开发 / 测试引用，不重写 |
| 非功能数字目标 | `nfr.md` | `REQ-NFR-*` | 架构 / 测试引用，不复制数字 |
| 验收门禁 | `acceptance.md` | `ACC-*` | spec / test / evidence 引用，不自造标准 |
| 产品设计约束 | `product-design.md` | `DESIGN-/IA-/INTERACT-/INTEG-/CONSTR-*` | 架构 / 开发 design 引用，不重写交互 |
| 假设 / 依赖 / 风险 | `risks.md` | `ASSUM-* / DEP-* / RISK-*` | 别处只引用，不复写 |
| 灰度 / 监控 / 告警 / 回滚 | `rollout.md` | `ROLL-* / METRIC-* / ALERT-* / SOP-*` | 测试 / 工程 design 引用，不复写 |
| 术语定义 | `glossary.md` | `GLOSS-*` | 全部制品引用，不重复解释 |
| AI 问题框架 / 模型 / 数据 / 评估 / 护栏 | `ai-spec.md` | `AI-FRAME-* / MODEL-* / DATA-* / EVAL-* / GUARD-*` | adr / architecture / design 引用，不重写 AI 方案 |

### 架构设计层（3 个）

| 事实 | 主笔制品 | 引用 ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 系统架构边界 | `architecture.md` | `ARCH-*` | proposal / design 引用，不重画全局架构 |
| 关键技术决策 | `adr.md` | `ADR-*` | architecture / design / tasks 引用，不重复取舍过程 |
| NFR 实现策略 | `quality-attributes.md` | `QA-*` | design / test 引用，不重定义目标 |

### 开发实现层（4 个）

| 事实 | 主笔制品 | 引用 ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 工程 change 说明 | `proposal.md` | change id | specs / design / review 消费，不承载需求事实 |
| capability 行为契约 | `specs/**/*.md` | OpenSpec Requirement / Scenario | design / test 引用 |
| capability 内部实现 | `design.md` | 章节标题 + 上游 trace | tasks / code 消费 |
| 实施步骤 | `tasks.md` | checkbox / task id | `/opsx:apply` 跟踪 |

### 测试验证层（2 个）

| 事实 | 主笔制品 | 引用 ID | 下游怎么用 |
| :--- | :--- | :--- | :--- |
| 测试用例 | `test-cases.md` | `TC-*` | evidence 引用 |
| 测试证据 | `test-evidence.md` | `EV-*` | archive 与验收报告引用 |

## 制品职责表

| 制品 | 唯一回答的问题 | 严禁写 |
| :--- | :--- | :--- |
| `vision.md` | 为什么做、给谁、做什么范围、什么时候发 | 功能能力、NFR 数字、AI 方案、技术架构 |
| `stories.md` | 用户视角的场景与故事 | 系统视角规则、业务规则细节 |
| `requirements.md` | 系统应做哪些功能 | 行为契约、技术选型、AI 详细方案、UI 文案 |
| `nfr.md` | 系统属性的目标值是多少 | 功能行为、实现策略 |
| `acceptance.md` | 怎样算达标 | 需求叙述、测试执行步骤、实现方案 |
| `product-design.md` | 产品层的设计约束（原型 / IA / 交互） | 表结构、API 字段、技术架构 |
| `risks.md` | 产品视角的不确定性和缓解 | 工程实施风险细节、技术解决方案 |
| `rollout.md` | 怎么发布、监控、回滚、客服 | 工程部署细节、代码级监控 |
| `glossary.md` | 术语是什么意思 | 需求流程、架构方案 |
| `ai-spec.md` | 为什么用 AI、怎么用、怎么评、怎么兜底 | 具体模型品牌、Prompt 话术、代码实现 |
| `architecture.md` | 系统级边界和共享机制 | capability 内部实现 |
| `adr.md` | 哪些关键决策被选择、为什么 | 业务规则、普通任务 |
| `quality-attributes.md` | 非功能目标如何通过架构策略保障 | 重新定义目标值 |
| `proposal.md` | 本次工程 change 启动原因、改什么、影响什么 | PM 需求、架构正文、内部实现细节 |
| `specs/**/*.md` | capability 对外行为契约 | 业务背景、架构选型、任务清单 |
| `design.md` | capability 内部怎么实现 | 系统级架构、需求目标 |
| `tasks.md` | 怎么实施、怎么验证 | 新方案、新需求 |
| `test-cases.md` | 怎么测 | 验收标准重述、实测结果 |
| `test-evidence.md` | 实际跑了什么、结果如何 | 用例步骤重述、标准改写 |

## 易混边界

### `vision.md` vs `requirements.md`

| 维度 | `vision.md` | `requirements.md` |
| :--- | :--- | :--- |
| 视角 | 业务决策：为什么做、给谁、做哪些 | 系统视角：要实现哪些功能 |
| 颗粒度 | 一个版本 / 一条业务线 | 单条功能能力 |
| 内容 | VISION / GOAL / PERSONA / SCOPE / MILE | REQ-FN/ALG/SEC/DOC |
| 谁先写 | 先 | 后（引用 vision 的范围与目标） |

判断口诀：
- 影响"做不做、做到哪、给谁做"的决策，归 `vision.md`。
- "做这个具体功能"的能力描述，归 `requirements.md`。

### `requirements.md` vs `ai-spec.md`

| 维度 | `requirements.md` | `ai-spec.md` |
| :--- | :--- | :--- |
| 装什么 | AI 类功能的能力描述 + AI-Boundary 概要 | AI 方案详细规约（框架 / 模型 / 数据 / 评估 / 护栏） |
| 关系 | 上游 | 引用并扩展 |

判断口诀：
- "用户能用 AI 做什么"，归 `requirements.md`。
- "为什么用 AI、用什么数据训、达到什么评估指标、失败怎么办"，归 `ai-spec.md`。

### `product-design.md` vs `architecture.md` vs `design.md`

| 维度 | `product-design.md` | `architecture.md` | `design.md` |
| :--- | :--- | :--- | :--- |
| 视角 | 产品层（信息 + 交互） | 系统级（跨 capability） | capability 内部 |
| 内容 | 原型 / IA / loading-空-错 / 集成点 / 已知约束 | 系统分层、共享接口、降级、安全、可观测 | 内部 API、数据结构、状态流、错误处理 |
| 主笔 | PM | 架构师 | 开发 |

判断口诀：
- "信息怎么组织、用户看到什么"，归 `product-design.md`。
- "系统怎么分层、跨系统怎么调用"，归 `architecture.md`。
- "单个 capability 内部怎么实现"，归 `design.md`。

### `acceptance.md` vs `ai-spec.md EVAL-*`

| 维度 | `acceptance.md` | `ai-spec.md EVAL-*` |
| :--- | :--- | :--- |
| 装什么 | 上线门禁（功能 + 性能 + 准确率 + fallback） | AI 持续运营评估（在线 / 回归 / 类别级 / 节奏） |
| 时机 | 上线前必过 | 上线后持续监督 |

判断口诀：
- 上线前必须达标的指标，归 `acceptance.md`。
- 上线后持续监督的指标和回归阈值，归 `ai-spec.md` 的 `EVAL-*`。

### `risks.md` vs `proposal.md` 风险段

| 维度 | `risks.md` | `proposal.md` 风险段 |
| :--- | :--- | :--- |
| 视角 | 产品层（价值 / 可用性 / 可行性 / 商业可行性） | 工程层（架构耦合 / 性能预算 / 数据迁移） |
| 时间窗 | 立项到生命周期 | 本次工程 change |

判断口诀：
- 产品视角的 4 类风险，归 `risks.md`。
- 单次工程变更的实施风险，归 `proposal.md`。

### `acceptance.md` vs `test-cases.md`

| 维度 | `acceptance.md` | `test-cases.md` |
| :--- | :--- | :--- |
| 视角 | PM：什么算通过 | 测试：怎样验证 |
| 内容 | predicate、target、dataset、measurement | 前置条件、步骤、数据、预期、执行方式 |
| 下游关系 | 验收事实源 | 引用 `ACC-*` 后设计测试 |

## 禁止重复清单

```text
[ ] vision.md 不出现功能能力描述、NFR 数字、AI 模型方案。
[ ] stories.md 不写系统规则,只写用户视角场景与故事。
[ ] requirements.md 不出现完整 GIVEN/WHEN/THEN、表名、接口字段、AI 模型方案。
[ ] nfr.md 是唯一非功能目标值来源,架构层不重写目标值。
[ ] acceptance.md 不复述需求正文,只写 predicate、样例、验证方法。
[ ] product-design.md 不出现表结构、API 字段、视觉规范。
[ ] risks.md 是产品视角风险,工程实施风险归 proposal.md。
[ ] rollout.md 不写代码级监控实现,只写埋什么、阈值多少。
[ ] glossary.md 是术语唯一事实源,其他制品只引用 GLOSS-*。
[ ] ai-spec.md 不指定具体模型品牌或版本,品牌选型归 adr.md。
[ ] architecture.md 不写 capability 内部实现。
[ ] design.md 不重写 architecture 中的共享接口和全局决策。
[ ] proposal.md 不复述需求和架构,只引用上游 ID。
[ ] specs/**/*.md 不写业务背景,只写行为契约。
[ ] test-cases.md 不重写 ACC-* predicate。
[ ] test-evidence.md 不修改通过标准。
```

## 引用语法规范

推荐统一写在 front-matter：

```yaml
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/vision.md#VISION-001
    - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-001
    - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-LATENCY
    - openspec/changes/nlp-command-intake-pm/ai-spec.md#GUARD-001
    - openspec/changes/nlp-command-intake-arch/architecture.md#ARCH-010
    - openspec/changes/nlp-command-intake-arch/adr.md#ADR-001
```

不允许：

```text
"参考前面需求"
"按架构师讨论的方案"
"和之前实现一致"
```

## Review Checklist

```text
[ ] 制品只回答自己的核心问题。
[ ] 上游事实只通过 ID 引用。
[ ] 下游有真实延伸,而不是复述。
[ ] trace.upstream 可机器解析。
[ ] approved ID 未被重命名。
[ ] 所有 AI 能力都有可测试降级路径 (ACC-*-FALLBACK + GUARD-*)。
[ ] AI 类制品声明"不调用公网 LLM/API/SaaS"。
[ ] 训练集与评估集严格隔离。
```

## 相关文档

- [架构总览](architecture-overview.md)
- [角色与制品流转契约](roles-and-handoff.md)
- [需求包设计原则](requirements-package-principles.md)
- [需求包内容清单](requirements-package-contents.md)
- [制品生命周期](lifecycle.md)
- [PRD 内容参考清单](prd-content-reference.md)
