---
schema: spec-driven-s
change-type: s
artifact: proposal
status: ready-to-archive
owner: 开发.赵六
reviewers:
  - 产品.李四
  - 测试.孙七
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pm/requirements.md#REQ-FN-NLP-020
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
---

## Why

满足 REQ-FN-NLP-020(会议室预订意图)。当前 NLP 系统已支持 seat_apply / seat_query / seat_cancel,缺会议室预订意图。

## What Changes

### Modified Capabilities

- `nlp-command-intake`:意图集合扩展到含 `meeting_room_apply`,新增 4 个实体抽取分支(room_size / time / duration / purpose)。

### New Capabilities

- 无(本次仅扩展现有 capability)。

## Impact

- 代码:
  - `ai-services/nlp/intent_classifier.py` 加 meeting_room_apply 类别(few-shot 示例追加)
  - `ai-services/nlp/slot_extractor.py` 加 4 个新槽位抽取(time / duration / room_size / purpose)
  - `ai-services/nlp/data/intent-examples.yaml` 加 30 条新意图示例
- 配置:无新依赖
- 不改 API 签名:NlpParseResponse.intent 是 enum,扩展枚举值即可
- 不影响现有 seat_* 意图准确率(回归测试覆盖)

## AGENTS.md 硬约束自检

- [x] 不调用公网 LLM(沿用内网 vLLM)
- [x] AI 降级路径完整(ACC-NLP-MEETING-ROOM-FALLBACK)
- [x] 不出企业内网(沿用 nlp-command-intake ARCH-005 边界)
- [x] 中文 NFC(沿用 add-nlp-intent-slot 的 NFC 归一化函数)

## 升档触发自检

- [x] 不跨多个 capability(仅 nlp-command-intake)
- [x] 不调整 NFR 目标值
- [x] 不影响多团队(单团队 1 周完成)

档位 `s` 确认。
