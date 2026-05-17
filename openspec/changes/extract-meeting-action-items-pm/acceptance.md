---
id: extract-meeting-action-items-pm
schema: pm-driven
artifact: acceptance
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/extract-meeting-action-items-pm/requirements.md
  downstream: []
---

# 验收门禁:会议要点与待办抽取

## 索引

| ID | 关联需求 | 类型 | 表达式 | 测量方式 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| ACC-MTG-EXTRACT-LATENCY | REQ-FN-MTG-001 | performance | extract_latency_p95_ms <= 60000 | scheduled-batch-bench | draft |
| ACC-MTG-EXTRACT-ACCURACY | REQ-FN-MTG-001 | accuracy | action_item_f1 >= 0.85 AND summary_satisfaction >= 0.80 | offline-eval + 人工抽检 | draft |
| ACC-MTG-EXTRACT-FALLBACK | REQ-FN-MTG-001 | fallback | fallback_path_pass_rate == 1.0 | chaos-test | draft |
| ACC-MTG-EDIT-LATENCY | REQ-FN-MTG-002 | performance | edit_save_latency_p95_ms <= 1000 | benchmark | draft |
| ACC-MTG-PUSH-SUCCESS | REQ-FN-MTG-003 | functional | push_success_rate >= 0.99 | production-traffic | draft |
| ACC-MTG-SEC-NETWORK | REQ-SEC-MTG-001 | security | external_llm_call_count == 0 AND pii_in_extract_result_count == 0 | network-audit + log-audit | draft |

---

## ACC-MTG-EXTRACT-LATENCY:会议结束到推送的端到端延迟

```yaml
id: ACC-MTG-EXTRACT-LATENCY
status: draft
requirements:
  - REQ-FN-MTG-001
type: performance
expr: extract_latency_p95_ms <= 60000
metric: extract_latency_p95_ms
target: "<= 60000"
unit: ms
measurement: scheduled-batch-bench
dataset: meeting-transcripts-300-labeled
sample-size: 300
baseline: 0(全新能力)
error-path-criteria:
  - condition: 会议文字稿超长(> 25000 字)
    expected: 截断后端到端 P95 仍 <= 90000 ms
  - condition: AI 服务超时(单调用 > 30s)
    expected: 触发 ACC-MTG-EXTRACT-FALLBACK
trace:
  upstream:
    - REQ-FN-MTG-001
```

### 输入输出样例

```json
{
  "example_id": "EX-MTG-LAT-001",
  "input": {
    "meeting_id": "wx-mtg-abc-123",
    "transcript": "(8000 字会议文字稿)"
  },
  "expected_output": {
    "extraction_id": "ext-456",
    "meeting_summary": "讨论 2026 Q3 NLP 上线计划...",
    "key_points": ["..."],
    "action_items": [
      {"text": "...", "owner_candidate": "emp001", "due_date_candidate": "2026-06-15"}
    ],
    "confidence": ">= 0.75",
    "trace_id_required": true,
    "completed_within_ms": "<= 60000"
  }
}
```

### 验证方法

- benchmark:meeting-transcripts-300-labeled 数据集
- P95 ≤ 60000 ms,trace_id 100% 覆盖

---

## ACC-MTG-EXTRACT-ACCURACY:抽取准确率

```yaml
id: ACC-MTG-EXTRACT-ACCURACY
status: draft
requirements:
  - REQ-FN-MTG-001
type: accuracy
expr: action_item_f1 >= 0.85 AND summary_satisfaction >= 0.80
metric: action_item_f1
target: ">= 0.85"
unit: ratio
measurement: offline-eval + 人工抽检
dataset: meeting-eval-v1
sample-size: 200
baseline: 0
sub-metrics:
  - name: summary_satisfaction
    target: ">= 0.80"
    measurement: 人工 5 分制评分,>= 4 分算满意
  - name: action_item_f1
    target: ">= 0.85"
  - name: action_item_owner_recall
    target: ">= 0.70"
trace:
  upstream:
    - REQ-FN-MTG-001
```

### 验证方法

- 离线批量推理 200 条人工标注会议
- F1 / Satisfaction / Recall 三指标达标

---

## ACC-MTG-EXTRACT-FALLBACK:抽取降级(AI 项目必填)

```yaml
id: ACC-MTG-EXTRACT-FALLBACK
status: draft
requirements:
  - REQ-FN-MTG-001
type: fallback
expr: fallback_path_pass_rate == 1.0
metric: fallback_path_pass_rate
target: "= 1.0"
unit: ratio
measurement: chaos-test
dataset: meeting-fallback-cases
baseline: 0
fallback-conditions:
  - AI 服务超时(单调用 > 30s)
  - 模型置信度 < 0.5
  - 文字稿质量极差(transcript_quality=low)
  - 会议涉及高敏分类
expected-behavior:
  - 推送空白模板由主持人手动填写
  - 流程不阻塞,不丢失会议
  - 记录降级原因 + trace_id
trace:
  upstream:
    - REQ-FN-MTG-001
    - AGENTS.md §Hard Constraints
```

### 样例

```json
{
  "example_id": "EX-MTG-FB-001",
  "input": {
    "scenario": "ai_service_timeout",
    "meeting_id": "wx-mtg-xyz"
  },
  "expected_output": {
    "fallback_triggered": true,
    "fallback_reason": "ai_service_timeout",
    "next_screen": "manual_template",
    "trace_id_logged": true
  }
}
```

---

## ACC-MTG-EDIT-LATENCY:编辑保存延迟

```yaml
id: ACC-MTG-EDIT-LATENCY
status: draft
requirements:
  - REQ-FN-MTG-002
type: performance
expr: edit_save_latency_p95_ms <= 1000
metric: edit_save_latency_p95_ms
target: "<= 1000"
unit: ms
measurement: benchmark
dataset: edit-trace-7d
baseline: 0
trace:
  upstream:
    - REQ-FN-MTG-002
```

---

## ACC-MTG-PUSH-SUCCESS:待办推送成功率

```yaml
id: ACC-MTG-PUSH-SUCCESS
status: draft
requirements:
  - REQ-FN-MTG-003
type: functional
expr: push_success_rate >= 0.99
metric: push_success_rate
target: ">= 0.99"
unit: ratio
measurement: production-traffic
dataset: push-7d-window
baseline: 0
error-path-criteria:
  - condition: 待办应用 API 5xx
    expected: 自动重试 3 次后降级到企业微信文字消息
trace:
  upstream:
    - REQ-FN-MTG-003
```

---

## ACC-MTG-SEC-NETWORK:网络与脱敏

```yaml
id: ACC-MTG-SEC-NETWORK
status: draft
requirements:
  - REQ-SEC-MTG-001
type: security
expr: external_llm_call_count == 0 AND pii_in_extract_result_count == 0
metric: external_llm_call_count
target: "= 0"
unit: count
measurement: network-audit + log-audit
dataset: production-traffic-7d
baseline: "= 0"
hard-constraint: AGENTS.md §Hard Constraints
trace:
  upstream:
    - REQ-SEC-MTG-001
    - AGENTS.md §Hard Constraints
```

---

## 禁止

- 不复述需求叙述(归 requirements.md)
- 不写测试执行步骤(归 test-cases.md)
- 不写实现策略(归 design / architecture)
