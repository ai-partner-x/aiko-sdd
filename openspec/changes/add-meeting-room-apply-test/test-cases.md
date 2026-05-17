---
id: add-meeting-room-apply-test
schema: test-driven
artifact: test-cases
version: 1
status: ready-to-archive
owner: 测试.孙七
reviewers:
  - 开发.赵六
  - 产品.李四
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
    - openspec/changes/add-meeting-room-apply/specs/nlp-command-intake/spec.md
---

# 测试用例:会议室预订意图(s 档测试包)

## TC-MR-101 完整实体识别

- type: integration
- trace:
  - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM
  - openspec/changes/add-meeting-room-apply/specs/nlp-command-intake/spec.md (Scenario "happy path 完整实体")
- 输入: "帮我订明天下午 2 点的 5 人会议室开 1 小时,做季度 review"
- 预期: `intent == "meeting_room_apply"` AND `entities.room_size == 5` AND `entities.duration == "1 小时"` AND `entities.purpose == "季度 review"` AND `confidence >= 0.85`
- 测试脚本: `tests/integration/test_meeting_room_intent.py::test_full_entities`

## TC-MR-102 多轮补全 duration

- type: integration
- trace:
  - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM
  - openspec/changes/add-meeting-room-apply/specs/nlp-command-intake/spec.md (Scenario "happy path 缺时长进多轮")
- 输入轮 1: "订明天下午的 5 人会议室"
- 系统应: 追问 "请问开多久?"
- 输入轮 2: "1 小时"
- 预期: `entities.duration == "1 小时"` AND `confidence >= 0.80`
- 测试脚本: `tests/integration/test_meeting_room_intent.py::test_multi_turn_duration`

## TC-MR-103 fallback 低置信度

- type: fallback
- trace:
  - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
- 输入: "订个房间"
- 预期: `fallback_triggered == true` AND `fallback_reason == "low_confidence"` AND UI 跳转既有会议室申请表单
- 测试脚本: `tests/integration/test_meeting_room_intent.py::test_fallback_low_confidence`

## TC-MR-104 fallback AI 超时

- type: fallback
- trace:
  - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
- 前置: Toxiproxy 注入 9s 延迟
- 输入: "订明天会议室"
- 预期: `fallback_triggered == true` AND `fallback_reason == "ai_service_timeout"` AND `userInputPreserved == "订明天会议室"`
- 测试脚本: `tests/chaos/test_meeting_room_chaos.py::test_llm_timeout`

## TC-MR-105 回归不破坏 seat_*

- type: regression
- trace:
  - openspec/changes/add-meeting-room-apply/specs/nlp-command-intake/spec.md (Scenario "不破坏既有 seat_* 意图")
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-ACCURACY
- 输入: 历史 seat-eval-v1 数据集 1000 条
- 预期: 在新版本部署后,seat_apply / seat_query / seat_cancel 三类整体准确率不下降(≥ 上一版本)
- 测试脚本: `tests/regression/test_seat_intent_regression.py`
