---
id: <change-name>-pm
schema: pm-driven
artifact: rollout
version: 1
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
  - 运营.<姓名>
last-reviewed: YYYY-MM-DD
language: zh-CN
trace:
  upstream:
    - requirements.md
    - acceptance.md
  downstream: []
---

# 上线与运营：<名称>

本文是**产品视角**的发布、监控、回滚、运营手册。回滚 SOP 必须可执行，监控埋点必须覆盖核心路径。

## 索引

| ID | 类型 | 标题 | 等级 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| ROLL-001 | rollout | 灰度策略 | extended | draft |
| METRIC-001 | metric | 监控埋点 | core | draft |
| ALERT-001 | alert | 告警门槛 | extended | draft |
| SOP-001 | rollback | 回滚 SOP | core | draft |

---

## 1. ROLL-* 灰度策略

### ROLL-001：灰度方案

```yaml
id: ROLL-001
status: draft
strategy: by-user-group            # [extended] by-percentage | by-region | by-user-group | by-device
stages:                            # [extended]
  - stage: 1
    scope: <内部员工 / 部分用户 / 比例>
    duration: <时长>
    gates:                         # 进入下一阶段的门禁
      - metric: <ACC-* / METRIC-* ID>
        threshold: <阈值>
  - stage: 2
    scope: <扩大范围>
    duration: <时长>
    gates:
      - metric: <...>
        threshold: <...>
  - stage: 3
    scope: 全量
fallback-if-gate-fails: <灰度门禁未达标时的处置>  # [core]
owner: 产品.<姓名>
trace:
  upstream:
    - GOAL-001
    - ACC-<...>
```

---

## 2. METRIC-* 监控埋点

### METRIC-001：核心业务指标

```yaml
id: METRIC-001
status: draft
type: business                     # business | technical | ai-quality | user-feedback
event: <事件名,例: nlp_parse_invoked>     # [core] 任何项目必填
fields:                            # [core] 必埋字段
  - name: trace_id
    required: true
  - name: user_id
    required: true
  - name: parse_status              # success | failure | fallback
    required: true
  - name: parse_latency_ms
    required: true
sample-rate: 1.0                   # [core] 采样率
data-source: <落库位置>             # [extended]
related-acceptance:
  - ACC-NLP-LATENCY
owner: 数据.<姓名>
```

### METRIC-002：AI 质量指标

```yaml
id: METRIC-002
status: draft
type: ai-quality                   # [extended] AI 项目必填
event: nlp_parse_quality
fields:
  - name: intent_confidence
  - name: entity_completeness
  - name: fallback_trigger_reason
related-acceptance:
  - ACC-NLP-ACCURACY
```

---

## 3. ALERT-* 告警门槛

### ALERT-001：<告警名>

```yaml
id: ALERT-001
status: draft
metric: <监控指标>                  # [extended]
threshold: <阈值>                   # [extended]
window: <时间窗,例: 5min / 1h>      # [extended]
severity: P1                       # P0 | P1 | P2
receivers:                         # [core] 不能为空
  - <值班 oncall 列表>
escalation:                        # [full]
  - level: 1
    after: 5min
    to: <一线>
  - level: 2
    after: 15min
    to: <团队 lead>
runbook: <处置手册链接>             # [full]
```

---

## 4. SOP-* 标准操作

### SOP-001：回滚操作（任何规模必填，必须可执行）

```yaml
id: SOP-001
status: draft
type: rollback                     # [core] 硬性必填
trigger-conditions:                # [core] 什么情况触发回滚
  - <ALERT-001 触发 + 持续 10min>
  - <核心指标 GOAL-001 跌幅 > 20%>
steps:                             # [core] 每一步必须可执行
  - step: 1
    action: <立即关闭功能开关 X>
    command: <命令 / 控制台路径>
    expected: <预期效果>
  - step: 2
    action: <切流到旧路径>
    command: <命令>
    expected: <预期效果>
  - step: 3
    action: <验证旧路径恢复正常>
    verification: <验证方法>
owner: 运维.<姓名>
estimated-time: <预计耗时,例: 5min>
notification: <回滚后通知谁>
```

### SOP-002：客服培训与工单分类

```yaml
id: SOP-002
status: draft
type: customer-support             # [extended]
training-material: <培训材料链接>
ticket-categories:                 # 工单分类
  - <分类 1: 适用场景 + 处置流程>
  - <分类 2: 适用场景 + 处置流程>
faq: <FAQ 链接>
escalation-to-product: <什么情况升级到产品>
```

### SOP-003：用户文档与帮助

```yaml
id: SOP-003
status: draft
type: user-documentation           # [full]
user-guide: <用户手册链接>
in-app-help: <应用内帮助入口>
release-note: <版本说明链接>
```

---

## 5. 发布节奏

> [extended] 中大项目必填

| 阶段 | 时间 | 范围 | 验证 | 通过条件 |
| :--- | :--- | :--- | :--- | :--- |
| D-1 | 上线前 1 天 | 内部 staging | smoke test | 全部 ACC-* 通过 |
| D+0 | 上线日 | 5% 灰度 | 监控前 4 小时 | METRIC-001 正常 |
| D+3 | 第 3 天 | 30% 灰度 | 中期检查 | 关键 KPI 达标 |
| D+7 | 第 7 天 | 全量 | 全量检查 | 全部门禁达标 |

---

## 6. 沟通与营销策略

> [full] 大项目必填

```yaml
internal-announcement:
  audience: <谁需要被告知>
  channel: <渠道>
  date: YYYY-MM-DD
external-announcement:             # 对外公告
  channel: <渠道>
  date: YYYY-MM-DD
marketing-campaign:                # 营销
  scope: <范围>
  budget: <预算>
```

---

## 禁止

- 不写工程部署细节（那是 `design.md` / `tasks.md`）。
- 不写代码级监控实现（例如用什么库），只写**埋什么事件、什么字段、什么阈值**。
- 不省略回滚 SOP（任何规模必填，AGENTS.md 硬约束）。
- 告警接收人不能为空。
