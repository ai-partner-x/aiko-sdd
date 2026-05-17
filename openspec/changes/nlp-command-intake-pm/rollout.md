---
id: nlp-command-intake-pm
schema: pm-driven
artifact: rollout
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
  - 运营.许十一
last-reviewed: 2026-05-16
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
    - openspec/changes/nlp-command-intake-pm/acceptance.md
  downstream: []
---

# 上线与运营：NLP 指令入口

## 索引

| ID | 类型 | 标题 | 等级 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| ROLL-001 | rollout | 三阶段灰度 | extended | draft |
| METRIC-001 | business | 核心业务埋点 | core | draft |
| METRIC-002 | ai-quality | AI 质量埋点 | extended | draft |
| METRIC-003 | technical | 技术健康埋点 | core | draft |
| ALERT-001 | alert | P95 延迟告警 | extended | draft |
| ALERT-002 | alert | Fallback 触发告警 | extended | draft |
| ALERT-003 | alert | AI 可用性告警 | extended | draft |
| SOP-001 | rollback | 回滚 SOP | core | draft |
| SOP-002 | customer-support | 客服培训 | extended | draft |
| SOP-003 | user-documentation | 用户文档 | full | draft |

---

## 1. ROLL-001：三阶段灰度

```yaml
id: ROLL-001
status: draft
strategy: by-user-group
stages:
  - stage: 1
    name: 内部验证
    scope: 总部 600 名内部员工 (5%)
    duration: 21 天 (2026-07-01 → 2026-07-22)
    gates:
      - metric: ACC-NLP-LATENCY
        threshold: P95 <= 5000 ms 持续 1 周
      - metric: ACC-NLP-FALLBACK
        threshold: fallback_path_pass_rate == 1.0
      - metric: support_ticket_count_weekly
        threshold: <= 100
  - stage: 2
    name: 部门灰度
    scope: 研发 + 行政部门 (30%)
    duration: 21 天 (2026-07-23 → 2026-08-12)
    gates:
      - metric: nlp_entry_usage_rate
        threshold: >= 0.30
      - metric: GOAL-001
        threshold: seat_apply_completion_rate >= 0.75
  - stage: 3
    name: 全员开放
    scope: 全公司 100%
    duration: 持续运营
    gates:
      - metric: GOAL-001
        threshold: 持续 4 周 >= 0.85
      - metric: GOAL-003
        threshold: <= 100
fallback-if-gate-fails: |
  任一 stage 的 gate 未达标,暂停扩量,触发 SOP-001 部分回滚 (NLP 入口默认隐藏),
  并启动 review-log 记录原因 + 后续行动。
owner: 产品.李四
trace:
  upstream:
    - GOAL-001
    - ACC-NLP-LATENCY
    - ACC-NLP-FALLBACK
```

---

## 2. METRIC-* 监控埋点

### METRIC-001：核心业务埋点

```yaml
id: METRIC-001
status: draft
type: business
event: seat_apply.nlp_parse_invoked
fields:
  - name: trace_id
    required: true
  - name: user_id
    required: true
  - name: input_modality       # text | speech
    required: true
  - name: parse_status         # success | failure | fallback
    required: true
  - name: parse_latency_ms
    required: true
  - name: intent
    required: false
  - name: entity_count
    required: false
sample-rate: 1.0
data-source: 业务后台埋点系统
related-acceptance:
  - ACC-NLP-LATENCY
  - ACC-NLP-FALLBACK
owner: 数据.<姓名>
```

### METRIC-002：AI 质量埋点

```yaml
id: METRIC-002
status: draft
type: ai-quality
event: seat_apply.nlp_quality
fields:
  - name: trace_id
    required: true
  - name: intent_confidence
    required: true
  - name: entity_completeness  # 0..1
    required: true
  - name: confidence_tier      # high | medium | low
    required: true
  - name: fallback_trigger_reason
    required: false            # 仅 fallback 时填
  - name: user_corrected_fields
    required: false            # 用户修改了哪些字段 (反向反馈)
sample-rate: 1.0
related-acceptance:
  - ACC-NLP-ACCURACY
  - ACC-NLP-FALLBACK
related-eval:
  - EVAL-002
```

### METRIC-003：技术健康埋点

```yaml
id: METRIC-003
status: draft
type: technical
event: seat_apply.nlp_health
fields:
  - name: trace_id
    required: true
  - name: ai_service_status    # up | degraded | down
    required: true
  - name: dict_lookup_latency_ms
    required: true
  - name: model_version
    required: true
sample-rate: 1.0
related-acceptance:
  - ACC-NLP-LATENCY
  - ACC-OBS-TRACE
```

---

## 3. ALERT-* 告警门槛

### ALERT-001：P95 延迟告警

```yaml
id: ALERT-001
status: draft
metric: parse_latency_p95_ms
threshold: "> 5500"
window: 5min
severity: P1
receivers:
  - oncall@aiko-sdd
  - 架构.王五
escalation:
  - level: 1
    after: 5min
    to: oncall@aiko-sdd
  - level: 2
    after: 15min
    to: 架构.王五 + 产品.李四
runbook: wiki://oncall/nlp-latency-p95
```

### ALERT-002：Fallback 触发告警

```yaml
id: ALERT-002
status: draft
metric: fallback_trigger_rate_5min
threshold: "> 0.20"     # 5min 内 fallback 触发率 > 20%
window: 5min
severity: P0
receivers:
  - oncall@aiko-sdd
  - 产品.李四
escalation:
  - level: 1
    after: 3min
    to: oncall@aiko-sdd
  - level: 2
    after: 10min
    to: 产品.李四 + 架构.王五
runbook: wiki://oncall/nlp-fallback-spike
```

### ALERT-003：AI 可用性告警

```yaml
id: ALERT-003
status: draft
metric: ai_service_status
threshold: "= down 持续 1min"
window: 1min
severity: P0
receivers:
  - oncall@ai-platform
  - oncall@aiko-sdd
escalation:
  - level: 1
    after: 1min
    to: oncall@ai-platform
runbook: wiki://oncall/ai-service-down
```

---

## 4. SOP-* 标准操作

### SOP-001：回滚 SOP（任何规模必填）

```yaml
id: SOP-001
status: draft
type: rollback
trigger-conditions:
  - ALERT-002 触发并持续 10 分钟
  - GOAL-001 (seat_apply_completion_rate) 跌幅 > 20% 持续 2 天
  - ACC-NLP-FALLBACK 测试失败
  - pii_in_log_count > 0
steps:
  - step: 1
    action: 关闭 NLP 入口功能开关
    command: |
      curl -X POST http://feature-flag.internal/api/flag/seat_apply.nlp_enabled \
        -d '{"enabled": false}'
    expected: 用户进入"工位申请"直接看到表单 (不显示 NLP 输入)
  - step: 2
    action: 切流到旧表单路径
    command: 验证企业微信工作台入口跳转表单
    expected: 新用户从工作台进入表单
  - step: 3
    action: 验证旧路径恢复正常
    verification: |
      执行 smoke test:任意账号在表单完成 1 次申请,
      seat_apply.submitted 事件正常上报。
  - step: 4
    action: 通知与记录
    command: |
      在 #seat-apply-oncall 频道发布回滚公告,
      在 review-log.md 记录触发条件 + 时间 + 受影响用户数。
owner: 运维.<姓名>
estimated-time: 5min
notification: 产品.李四 + 架构.王五 + 客服 lead
```

### SOP-002：客服培训

```yaml
id: SOP-002
status: draft
type: customer-support
training-material: wiki://customer-support/nlp-launch-training-2026q3
ticket-categories:
  - category: AI 解析错误
    scenarios:
      - 楼栋识别错误 / 时间识别错误
    handling: 引导用户使用"修改"按钮 + 提交反馈 (录入工单)
  - category: AI 不响应
    scenarios:
      - 用户报告 NLP 输入页转圈无响应
    handling: 引导用户切换到表单 + 上报 ALERT-003
  - category: 用户不会用
    scenarios:
      - 不知道如何使用语音输入 / 怎么修改字段
    handling: 引导用户查看应用内帮助 (SOP-003) + 必要时电话指导
faq: wiki://customer-support/nlp-faq-v1
escalation-to-product: |
  - 同类问题 1 周内出现 >= 10 次,升级到产品 review
  - 涉及 PII / 合规问题,立即升级到安全团队
```

### SOP-003：用户文档与帮助

```yaml
id: SOP-003
status: draft
type: user-documentation
user-guide: wiki://help/seat-apply-nlp
in-app-help: NLP 输入页右上角"?"按钮 → 3 屏教程
release-note: wiki://release/2026q3-seat-apply-nlp
```

---

## 5. 发布节奏

| 阶段 | 时间 | 范围 | 验证 | 通过条件 |
| :--- | :--- | :--- | :--- | :--- |
| D-7 | 2026-06-24 | 内部 staging | 全套 E2E + 压测 | 全部 ACC-* 通过 |
| D-3 | 2026-06-28 | 内部预生产 | smoke test + 安全审计 | 无 P0 / P1 缺陷 |
| D+0 | 2026-07-01 | 5% 内部灰度 (ROLL-001 stage 1) | 监控前 4 小时 + 每日复盘 | METRIC-001 / ALERT-001-003 正常 |
| D+21 | 2026-07-22 | 30% 部门灰度 (stage 2) | 中期检查 | GOAL-001 / GOAL-003 达标 |
| D+42 | 2026-08-12 | 100% 全员 (stage 3) | 全量检查 | 4 周持续达标 |

---

## 6. 沟通与营销策略

> [full] 大项目必填，本期仅做内部沟通

```yaml
internal-announcement:
  audience: 全公司员工
  channel: 企业微信公告 + 部门 lead 同步
  date: 2026-07-01 (随灰度启动)
external-announcement:
  channel: 无 (本期不对外)
marketing-campaign:
  scope: 内部 (员工通讯录广播 + 工作台 banner)
  budget: 无新增预算
```

## 禁止

- 不写工程部署细节（在 `design.md` / `tasks.md`）。
- 不写代码级监控实现，只写**埋什么、阈值多少**。
- 不省略 `SOP-001 rollback`（AGENTS.md 硬约束）。
