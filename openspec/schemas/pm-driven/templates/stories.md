---
id: <change-name>-pm
schema: pm-driven
artifact: stories
version: 1
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
last-reviewed: YYYY-MM-DD
language: zh-CN
trace:
  upstream:
    - vision.md
  downstream: []
---

# 用户场景与故事：<名称>

本文从**用户视角**描述触发场景与用户故事。`requirements.md` 引用 `SCEN-* / STORY-*` 来表达系统应做什么。

## 索引

| ID | 类型 | 标题 | 关联 persona | 优先级 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| SCEN-001 | scenario | 主路径场景 | PERSONA-001 | — | draft |
| STORY-001 | story | 用户故事 1 | PERSONA-001 | P0 | draft |

---

## 1. SCEN-* 用户场景

### SCEN-001：<场景名称>（主路径）

```yaml
id: SCEN-001
status: draft
type: happy-path                   # happy-path | error-path | edge-case
trigger: <用户在做什么 / 什么时间 / 什么设备 / 什么状态>     # [core]
persona: PERSONA-001                                       # [extended]
main-flow:                                                 # [core]
  - <步骤 1>
  - <步骤 2>
  - <步骤 3>
expected-outcome: <用户期望结果>                            # [core]
constraints:                                               # [extended]
  - <网络 / 权限 / 合规 / 性能约束>
related-scenarios:                                         # [full]
  - SCEN-002
trace:
  upstream:
    - VISION-001
    - PERSONA-001
```

### SCEN-002：<场景名称>（异常路径）

```yaml
id: SCEN-002
status: draft
type: error-path                   # [extended] 中大项目必填
trigger: <异常触发条件>
persona: PERSONA-001
main-flow:
  - <异常步骤 1>
  - <异常步骤 2>
expected-outcome: <异常情况下的期望结果>
```

---

## 2. STORY-* 用户故事

### STORY-001：<故事简述>

```yaml
id: STORY-001
status: draft
narrative: |                       # [core]
  作为 <角色>,
  我想 <动作>,
  以便 <价值>。
priority: P0                       # [core]  P0 | P1 | P2 (或 Must / Should / Could)
persona: PERSONA-001               # [extended]
scenarios:                         # [extended]
  - SCEN-001
acceptance:                        # [core] 关联 acceptance.md 中的 ACC-*
  - ACC-<...>
owner: 产品.<姓名>
trace:
  upstream:
    - PERSONA-001
    - SCEN-001
  downstream: []                   # 由 requirements.md 中的 REQ-* 引用本 STORY-* 后回填
```

### STORY-002：<下一个故事>

<!-- 复制上方区块,补全字段。 -->

---

## 用户旅程图

> [full] 大项目建议绘制完整用户旅程,展示故事之间的衔接关系。

```mermaid
journey
  title <用户名称> 的工作旅程
  section <阶段 1>
    <步骤>: 5: <角色>
  section <阶段 2>
    <步骤>: 3: <角色>
```

## 禁止

- 不写"作为系统..."（必须是用户视角，系统视角归 `requirements.md`）。
- 一个 story 只描述**一件用户能感知到的事**，不打包多个能力。
- 不在本文写业务规则、技术约束、UI 文案。
