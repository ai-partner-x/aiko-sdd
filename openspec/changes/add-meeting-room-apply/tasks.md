---
schema: spec-driven-s
change-type: s
artifact: tasks
status: ready-to-archive
owner: 开发.赵六
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply/specs/nlp-command-intake/spec.md
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
---

# 实施任务清单:会议室预订意图

## 1. 实现

<!-- s 档无 design.md,关键实现思路用注释承载 -->

- [x] 1.1 在 `ai-services/nlp/intent_classifier.py` 的 INTENT_LABELS 加 `meeting_room_apply`
- [x] 1.2 在 `data/intent-examples.yaml` 加 30 条 few-shot 示例(覆盖 happy / 多轮 / 边界)
       <!-- 实现思路: 1) 标准句式 12 条 2) 多变体表达 12 条 3) 反例 6 条避免误判 -->
- [x] 1.3 在 `slot_extractor.py` 加 `extract_room_size / time / duration / purpose` 4 个函数
- [x] 1.4 复用 `add-nlp-intent-slot` 的 NFC 归一化(`unicodedata.normalize('NFC', x)`)

## 2. 验证

- [x] 2.1 单元测试 `test_meeting_room_intent.py` 覆盖 4 个 happy / 多轮 Scenario
- [x] 2.2 集成测试 `test_intent_pipeline_with_meeting_room.py` 走完整 pipeline
- [x] 2.3 回归测试 `test_seat_intent_regression.py` 验证 seat_* 准确率不下降

## 3. 性能 / 准确率验证

- [x] 3.1 跑 benchmark `pytest benchmarks/nlp_meeting_room_bench.py`
       期望: ACC-NLP-MEETING-ROOM = `meeting_room_intent_accuracy >= 0.92`
- [x] 3.2 数据集: nlp-meeting-room-eval-v1(参 PM acceptance.md)

## 4. 降级验证

- [x] 4.1 chaos-test 注入低置信度 + LLM 超时,验证 ACC-NLP-MEETING-ROOM-FALLBACK
- [x] 4.2 fallback_path_pass_rate == 1.0
- [x] 4.3 UI 提示文案与 spec scenario 一致

## 5. 回滚步骤

- [x] 5.1 关闭 `feature_flag.nlp_meeting_room_enabled`(回到只识别 seat_*)
- [x] 5.2 验证关闭后 NLP 服务对 meeting_room utterance 直接走 fallback,不 5xx
