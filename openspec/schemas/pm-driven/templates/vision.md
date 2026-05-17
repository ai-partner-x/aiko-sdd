---
id: <change-name>-pm
schema: pm-driven
artifact: vision
version: 1
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
last-reviewed: YYYY-MM-DD
language: zh-CN
scale: medium                    # small | medium | large (项目规模,影响字段三档要求)
changelog:                       # [extended] 中大项目必填
  - version: 1
    date: YYYY-MM-DD
    author: 产品.<姓名>
    change: 初稿
trace:
  upstream: []                   # 业务输入 / 用户调研 / 战略文档链接
  downstream: []
---

# 产品愿景：<名称>

本文是"为什么做 + 给谁做 + 做什么范围 + 什么时候发"的唯一事实源。其他 PM 制品引用 `VISION-* / GOAL-* / PERSONA-* / SCOPE-* / MILE-*`,不重述。

## 索引

| ID | 类别 | 标题 | 状态 |
| :--- | :--- | :--- | :--- |
| VISION-001 | problem | 问题陈述 | draft |
| GOAL-001 | metric | 北极星指标 | draft |
| PERSONA-001 | user | 主 persona | draft |
| SCOPE-001 | scope | 本期范围 | draft |
| MILE-001 | milestone | 业务里程碑 | draft |

---

## 1. VISION-* 问题陈述（Why）

### VISION-001：<问题简述>

```yaml
id: VISION-001
status: draft
current-state: <用户/系统今天是怎么完成这件事的>          # [core]
pain-points:                                              # [core]
  - <用户/业务的具体损失>
evidence:                                                 # [extended] 至少一条定量证据
  - source: <数据 / 调研 / 客诉 / 竞品分析>
    value: <具体数字>
    date: YYYY-MM-DD
impact-scope:                                             # [core]
  affected-users: <规模>
  business-value: <收入 / 战略重要性>
timing: <为什么现在做>                                     # [core]
cost-of-inaction: <不做的代价>                             # [extended]
owner: 产品.<姓名>
trace:
  upstream: []
```

---

## 2. GOAL-* 目标与成功指标

### GOAL-001：北极星指标

```yaml
id: GOAL-001
status: draft
type: north-star                  # north-star | kpi | guardrail | failure
metric: <可量化指标名>             # [core]
data-source: <数据源>              # [core]
baseline: <当前值>                 # [core]
target: <目标值>                   # [core]
window: <30d | 90d | 半年>         # [core]
owner: 产品.<姓名>
trace:
  upstream: []
```

### GOAL-002：主要 KPI

```yaml
id: GOAL-002
status: draft
type: kpi                          # [extended] 中大项目必填
# 字段同上
```

### GOAL-003：Guardrail 指标（不能恶化）

```yaml
id: GOAL-003
status: draft
type: guardrail                    # [extended]
description: <不能恶化的指标,例: 错误率 / 申诉率 / 客服工单 / 留存>
```

### GOAL-099：失败标准

```yaml
id: GOAL-099
status: draft
type: failure                      # [full] 大项目必填
description: <什么情况就放弃 / 回滚>
threshold: <具体阈值>
```

---

## 3. PERSONA-* 目标用户

### PERSONA-001：<主 persona 名称>

```yaml
id: PERSONA-001
status: draft
type: primary                      # primary | secondary | anti
role: <角色>                       # [core]
scale: <规模 / 占比>               # [core]
typical-work: <典型工作>           # [core]
pain-points:                       # [core]
  - <痛点>
tech-level: <技术熟练度>           # [extended]
device: <设备 / 环境>              # [extended]
research-source: <访谈 / 问卷 / 行为日志>  # [extended]
```

### PERSONA-002：<次 persona>

```yaml
id: PERSONA-002
type: secondary                    # [extended]
# 字段同上
```

### PERSONA-099：反 persona

```yaml
id: PERSONA-099
type: anti                         # [full]
description: <明确不服务的人 + 原因>
```

---

## 4. SCOPE-* 范围与非范围

### SCOPE-001：本期范围

```yaml
id: SCOPE-001
status: draft
version: <本期版本号>
in-scope:                          # [core]
  - <本期交付的能力 1>
  - <本期交付的能力 2>
out-of-scope:                      # [core] 比 in-scope 还重要
  - <本期不做但未来可能做的事>
wont-do:                           # [extended] 明确不做
  - item: <不做的事>
    reason: <原因>
boundaries:                        # [full] 大项目必填
  vs-previous-version: <边界>
  vs-next-version: <边界>
```

---

## 5. MILE-* 业务里程碑

### MILE-001：<里程碑名称>

```yaml
id: MILE-001
status: draft
phase: <阶段名>                    # [extended]
date: YYYY-MM-DD                   # [extended]
deliverable: <业务视角的交付物>     # [extended]
owner: 产品.<姓名>
review-gate: <评审节点>            # [full]
external-dependency: <对外承诺>     # [full]
risk-buffer: <风险缓冲>            # [full]
```

---

## 关联调研与原型

> [full] 大项目必填

- 用户调研报告: <链接>
- 竞品分析: <链接>
- 高保真原型: <链接,详细原型放 product-design.md>

## 禁止

- 不写功能能力（那是 `requirements.md`）。
- 不写非功能数字（那是 `nfr.md`）。
- 不写 AI 模型方案（那是 `ai-spec.md`）。
- 不把指标写成形容词（"提升体验"），必须有 metric / baseline / target / window。
