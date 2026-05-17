---
id: add-meeting-room-apply-pm
schema: pm-driven
artifact: acceptance
version: 1
status: ready-to-archive
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pm/requirements.md
  downstream: []
---

# 验收门禁:NLP 会议室预订意图

## 索引

| ID | 关联需求 | 类型 | 表达式 | 测量方式 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| ACC-NLP-MEETING-ROOM | REQ-FN-NLP-020 | accuracy | meeting_room_intent_accuracy >= 0.92 | offline-eval | draft |
| ACC-NLP-MEETING-ROOM-FALLBACK | REQ-FN-NLP-020 | fallback | fallback_path_pass_rate == 1.0 | chaos-test | draft |

---

## ACC-NLP-MEETING-ROOM:会议室预订意图准确率

```yaml
id: ACC-NLP-MEETING-ROOM
status: draft
requirements:
  - REQ-FN-NLP-020
type: accuracy
expr: meeting_room_intent_accuracy >= 0.92 AND entity_f1 >= 0.85
metric: meeting_room_intent_accuracy
target: ">= 0.92"
unit: ratio
measurement: offline-eval
dataset: nlp-meeting-room-eval-v1
sample-size: 200
baseline: 0
trace:
  upstream:
    - REQ-FN-NLP-020
    - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-ACCURACY
```

### 输入输出样例

```json
{
  "example_id": "EX-MR-001",
  "input": {
    "text": "帮我订明天下午 2 点的 5 人会议室开 1 小时,做季度 review"
  },
  "expected_output": {
    "intent": "meeting_room_apply",
    "entities": {
      "room_size": 5,
      "time": "明天下午 2 点",
      "duration": "1 小时",
      "purpose": "季度 review"
    },
    "confidence": ">= 0.85",
    "trace_id_required": true
  }
}
```

### 验证方法

- 离线批量推理 nlp-meeting-room-eval-v1(200 条)
- 整体准确率 ≥ 0.92,entity_f1 ≥ 0.85
- 数据集与训练集严格隔离(沿用 DATA-001 isolation: strict)

---

## ACC-NLP-MEETING-ROOM-FALLBACK:会议室预订降级(AI 必填门禁)

```yaml
id: ACC-NLP-MEETING-ROOM-FALLBACK
status: draft
requirements:
  - REQ-FN-NLP-020
type: fallback
expr: fallback_path_pass_rate == 1.0
metric: fallback_path_pass_rate
target: "= 1.0"
unit: ratio
measurement: chaos-test
dataset: meeting-room-fallback-suite
baseline: 0
fallback-conditions:
  - AI 服务超时(沿用 ARCH-004 8s)
  - 模型置信度 < 0.6
  - 多轮 3 轮未补全
expected-behavior:
  - 自动切换到既有会议室申请表单
  - 保留用户原始输入
  - 记录降级原因 + trace_id
trace:
  upstream:
    - REQ-FN-NLP-020
    - AGENTS.md §Hard Constraints
    - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-FALLBACK
```

### 样例

```json
{
  "example_id": "EX-MR-FB-001",
  "input": {
    "scenario": "low_confidence",
    "user_input": "订个房间"
  },
  "expected_output": {
    "fallback_triggered": true,
    "fallback_reason": "low_confidence",
    "next_screen": "manual_meeting_room_form",
    "user_input_preserved": "订个房间"
  }
}
```

## 禁止

- 不复述需求叙述(归 requirements.md)
- 不写测试执行步骤(归 test-cases.md)
- 不写实现策略(归 design / architecture)
