---
id: add-nlp-intent-slot-test
schema: test-driven
artifact: test-cases
status: draft
owner: 测试.示例
reviewers:
  - 开发.示例
  - 产品.示例
version: 1
language: zh-CN
change-type: s
scale: small
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-FALLBACK
    - openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.md
---

# 测试用例(s 档测试层最小集)

s 档测试 evidence 选填,本示例仅写 test-cases。

## TC-NLP-101 楼栋槽位识别 - 标准名

- type: integration
- trace:
  - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
  - openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.md#Scenario-happy-path-标准楼栋名
- 输入: "帮我看主楼三层有没有空位"
- 预期: `slots.building == "GLOSS-001"` AND `slots.floor == 3` AND `confidence >= 0.92`
- 验证方法: 调用 NLP API `/api/ai/nlp/parse`,断言响应字段
- 测试脚本: `tests/integration/test_nlp_slot_building.py::test_standard_name`

## TC-NLP-102 楼栋槽位识别 - 别名

- type: integration
- trace:
  - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
- 输入: "总部楼有空位吗"
- 预期: `slots.building == "GLOSS-001"` AND `confidence >= 0.85`
- 验证方法: 同 TC-NLP-101
- 测试脚本: `tests/integration/test_nlp_slot_building.py::test_alias_name`

## TC-NLP-103 fallback 路径(s 档 AI 类必填)

- type: fallback
- trace:
  - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-FALLBACK
  - openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.md#Scenario-fallback-path-低置信度
- 输入: "帮我看那个楼"
- 预期: `slots.building == null` AND `fallback_triggered == true` AND UI 展示全楼栋列表
- 验证方法: API 断言 + Selenium 验证 UI 文案
- 测试脚本: `tests/integration/test_nlp_slot_building.py::test_fallback_low_confidence`

## TC-NLP-104 NFC 编码(AGENTS.md 硬约束)

- type: unit
- trace:
  - AGENTS.md §Hard Constraints "中文实体名 UTF-8 NFC"
- 输入: 含 NFD 形式的"主楼"(分解形式)
- 预期: NFC 归一化后能命中 GLOSS-001
- 测试脚本: `tests/unit/test_nfc_normalize.py::test_building_nfc`
