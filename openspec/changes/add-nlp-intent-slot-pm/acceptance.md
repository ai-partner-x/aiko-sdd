---
id: add-nlp-intent-slot-pm
schema: pm-driven
artifact: acceptance
status: draft
owner: 产品.示例
reviewers:
  - 架构.示例
  - 开发.示例
  - 测试.示例
version: 1
language: zh-CN
change-type: s
scale: small
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot-pm/requirements.md#REQ-FN-NLP-010
---

# 验收门禁

## ACC-NLP-SLOT-BUILDING

```yaml
id: ACC-NLP-SLOT-BUILDING
predicate: "slot_building_extraction_accuracy >= 0.92"
metric: slot_building_extraction_accuracy
target: ">= 0.92"
unit: ratio
measurement: offline-benchmark
dataset: nlp-200-building-utterances
baseline: current-no-slot
trace:
  requirement:
    - openspec/changes/add-nlp-intent-slot-pm/requirements.md#REQ-FN-NLP-010
samples:
  - input: "帮我看主楼三层有没有空位"
    output:
      intent: query_seat_availability
      slots:
        building: "GLOSS-001"  # 主楼
        floor: 3
  - input: "查 B 座工位"
    output:
      intent: query_seat_availability
      slots:
        building: "GLOSS-002"  # B 座
```

## ACC-NLP-SLOT-FALLBACK

```yaml
id: ACC-NLP-SLOT-FALLBACK
predicate: "fallback_path_pass_rate == 1.0"
metric: fallback_path_pass_rate
target: "== 1.0"
unit: ratio
measurement: integration-test
dataset: nlp-fallback-cases
baseline: n/a
trace:
  requirement:
    - openspec/changes/add-nlp-intent-slot-pm/requirements.md#REQ-FN-NLP-010
ai-fallback: true
samples:
  - input: "帮我看那个楼"
    confidence: 0.42
    expected-behavior: 系统展示全部楼栋列表,用户手动点选
```
