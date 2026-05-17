---
id: add-meeting-room-apply-test
schema: test-driven
artifact: test-evidence
version: 1
status: ready-to-archive
owner: 测试.孙七
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-test/test-cases.md
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
---

# 测试证据:会议室预订意图(s 档完工样板)

## 0. 总览

| EV ID | 关联 TC / ACC | 结果 | 时间 |
| :--- | :--- | :---: | :--- |
| EV-MR-101 | TC-MR-101 / ACC-NLP-MEETING-ROOM | ✅ | 2026-05-17 16:00 |
| EV-MR-102 | TC-MR-102 / ACC-NLP-MEETING-ROOM | ✅ | 2026-05-17 16:05 |
| EV-MR-103 | TC-MR-103 / ACC-NLP-MEETING-ROOM-FALLBACK | ✅ | 2026-05-17 16:10 |
| EV-MR-104 | TC-MR-104 / ACC-NLP-MEETING-ROOM-FALLBACK | ✅ | 2026-05-17 16:15 |
| EV-MR-105 | TC-MR-105 / ACC-NLP-ACCURACY(回归) | ✅ | 2026-05-17 16:30 |
| EV-MR-AGGREGATE | ACC-NLP-MEETING-ROOM | ✅ | 2026-05-17 17:00 |

整体通过率 6/6。

---

## EV-MR-101:完整实体识别

```yaml
id: EV-MR-101
status: pass
related-tc: TC-MR-101
related-acc: ACC-NLP-MEETING-ROOM
runner: pytest tests/integration/test_meeting_room_intent.py::test_full_entities
ci-run-id: ci-run-9901
input: 帮我订明天下午 2 点的 5 人会议室开 1 小时,做季度 review
output:
  intent: meeting_room_apply
  entities:
    room_size: 5
    time: 明天下午 2 点
    duration: 1 小时
    purpose: 季度 review
  confidence: 0.91
verdict: pass
duration_ms: 2140
trace_id: trace-aiko-mr-1ab3c4
```

---

## EV-MR-102:多轮补全 duration

```yaml
id: EV-MR-102
status: pass
related-tc: TC-MR-102
related-acc: ACC-NLP-MEETING-ROOM
runner: pytest tests/integration/test_meeting_room_intent.py::test_multi_turn_duration
ci-run-id: ci-run-9901
turn_1:
  input: 订明天下午的 5 人会议室
  missing: [duration]
  system_question: 请问开多久?
turn_2:
  input: 1 小时
  output:
    intent: meeting_room_apply
    entities:
      room_size: 5
      time: 明天下午
      duration: 1 小时
    confidence: 0.86
verdict: pass
duration_ms: 3520(双轮总计)
trace_id: trace-aiko-mr-2cd5e6
```

---

## EV-MR-103:fallback 低置信度

```yaml
id: EV-MR-103
status: pass
related-tc: TC-MR-103
related-acc: ACC-NLP-MEETING-ROOM-FALLBACK
runner: pytest + selenium
ci-run-id: ci-run-9902
input: 订个房间
output:
  fallback_triggered: true
  fallback_reason: low_confidence
  next_screen: manual_meeting_room_form
  user_input_preserved: 订个房间
  ui_observed:
    form_displayed: true
    hint_text: 信息不足,请使用表单
verdict: pass
duration_ms: 1830
trace_id: trace-aiko-mr-3ef7g8
```

---

## EV-MR-104:fallback AI 超时

```yaml
id: EV-MR-104
status: pass
related-tc: TC-MR-104
related-acc: ACC-NLP-MEETING-ROOM-FALLBACK
runner: chaos-test(Toxiproxy 注入 9s 延迟)
ci-run-id: ci-run-9903
input: 订明天会议室
output:
  fallback_triggered: true
  fallback_reason: ai_service_timeout
  user_input_preserved: 订明天会议室
verdict: pass
duration_ms: 8240
trace_id: trace-aiko-mr-4ah9i0
```

---

## EV-MR-105:回归不破坏 seat_*

```yaml
id: EV-MR-105
status: pass
related-tc: TC-MR-105
related-acc: openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-ACCURACY
runner: ai-eval-pipeline
ci-run-id: ci-run-9904
dataset: seat-eval-v1
sample-size: 1000
results:
  before_change:
    intent_accuracy: 0.928
    seat_apply: 0.943
    seat_query: 0.916
    seat_cancel: 0.880
  after_change:
    intent_accuracy: 0.932(+0.004)
    seat_apply: 0.945(+0.002)
    seat_query: 0.918(+0.002)
    seat_cancel: 0.882(+0.002)
target: 不下降(after >= before)
verdict: pass(全部上升,新意图未拉低旧意图准确率)
notes: |
  添加 meeting_room_apply 类别后,通过 few-shot 示例拓宽了模型对"申请类"意图的覆盖,
  反而轻微提升了 seat_* 准确率。
```

---

## EV-MR-AGGREGATE:会议室意图准确率聚合

```yaml
id: EV-MR-AGGREGATE
status: pass
related-acc: ACC-NLP-MEETING-ROOM
runner: ai-eval-pipeline + benchmark
ci-run-id: ci-run-9905
dataset: nlp-meeting-room-eval-v1
sample-size: 200
results:
  meeting_room_intent_accuracy: 0.945(189/200)
  entity_f1: 0.886
  per_entity:
    room_size: 0.94
    time: 0.91
    duration: 0.88
    purpose: 0.78
  fallback_path_pass_rate: 1.0
target:
  meeting_room_intent_accuracy: ">= 0.92"
  entity_f1: ">= 0.85"
verdict: pass(0.945 + 0.886)
notes: |
  purpose 实体 F1 偏低(0.78)是预期,用户表达多样化(可省略 purpose),
  但 ACC-NLP-MEETING-ROOM 主指标(intent_accuracy)与 entity_f1 整体均达标。
```

---

## 1. 上线 / 回滚记录

```yaml
deployment:
  staging-deploy: 2026-05-17 14:30(commit 8e2f3c5,feature_flag.nlp_meeting_room_enabled=true)
  production-deploy: 2026-05-18 09:00(stage 1 内部 5%,后续按 rollout 计划扩量)
rollback-tested: true
  scenario: 关闭 feature_flag 后 NLP 服务对 meeting_room utterance 走 fallback
  result: 5xx rate = 0,fallback_path_pass_rate = 1.0
```

## 2. 归档前 checklist

```text
[x] EV-MR-101..104 verdict = pass
[x] EV-MR-105 回归通过(seat_* 不下降)
[x] EV-MR-AGGREGATE 主指标达标(0.945 / 0.886)
[x] tasks.md 全勾完
[x] review-log 记录决策与豁免
[x] AGENTS.md 硬约束实测通过(NFC + 内网 + 降级)
```

跑 `AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh` 应通过。

## 禁止

- 不修改 ACC-* / TC-* 标准
- 不重写需求或场景
