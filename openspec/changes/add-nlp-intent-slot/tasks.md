---
schema: spec-driven-s
change-type: s
artifact: tasks
status: draft
owner: 开发.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.md
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-FALLBACK
---

## 1. 实现

<!-- s 档无 design.md,关键实现思路用注释承载,不超过 5 行 -->

- [x] 1.1 在 `ai-services/nlp/slot_extractor.py` 增加 `extract_building(utterance)` 函数
       <!-- 实现思路: 1) 走标准词表匹配 2) 走别名词表匹配 3) 走模糊匹配
            4) 计算置信度 5) 置信度 < 0.6 返回 None 触发 fallback -->
- [x] 1.2 新增 `ai-services/nlp/data/building-aliases.yaml`,内容来自 GLOSS-001/002 别名字段
- [x] 1.3 在 intent pipeline 中调用 `extract_building` 并填充 `slots.building`
- [x] 1.4 中文 NFC: 输入 utterance 与词表对比前必须 `unicodedata.normalize('NFC', x)`(AGENTS.md 硬约束)

## 2. 验证

- [x] 2.1 单元测试 `test_extract_building_happy.py` 覆盖标准名 + 别名两个 happy scenario
- [x] 2.2 单元测试 `test_extract_building_fallback.py` 覆盖低置信度 fallback scenario
- [x] 2.3 集成测试 `test_intent_pipeline_with_building.py` 走完整 pipeline

## 3. 性能 / 准确率验证

- [x] 3.1 跑 benchmark: `pytest benchmarks/nlp_slot_building_bench.py`
       期望: ACC-NLP-SLOT-BUILDING.target = `slot_building_extraction_accuracy >= 0.92`
- [x] 3.2 数据集: nlp-200-building-utterances(参 PM acceptance.md)

## 4. 降级验证

- [x] 4.1 手动触发置信度 < 0.6 场景,验证 ACC-NLP-SLOT-FALLBACK
- [x] 4.2 fallback 路径 pass_rate == 1.0(全部 fallback case 走通)
- [x] 4.3 UI 提示文案与 spec scenario 一致

## 5. 回滚步骤

- [x] 5.1 `git revert <commit>` + `kubectl rollout restart deploy/nlp-service`
- [x] 5.2 验证回滚后旧 intent / slot 识别不受影响
