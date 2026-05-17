---
schema: spec-driven-s
change-type: s
artifact: proposal
status: draft
owner: 开发.示例
reviewers:
  - 产品.示例
  - 测试.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot-pm/requirements.md#REQ-FN-NLP-010
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-FALLBACK
    - openspec/changes/add-nlp-intent-slot-pm/glossary.md#GLOSS-001
---

## Why

满足 REQ-FN-NLP-010(楼栋筛选槽位识别)。当前 NLP 模块意图识别已支持 intent 但 slot 仅含 floor / room,需要扩展 building slot。

## What Changes

### Modified Capabilities

- `nlp-command-intake`: 在现有意图识别 spec 中新增 `building` slot 抽取 requirement。

### New Capabilities

- 无(本次仅扩展现有 capability)。

## Impact

- 代码: `ai-services/nlp/slot_extractor.py` 增加 building 抽取分支
- 配置: 新增 `building-aliases.yaml` 别名词典
- 不引入新依赖
- 不改 API 签名
- 不破坏现有 intent / slot 识别准确率(参 ACC-NLP-LATENCY 等历史 ACC)

## AGENTS.md 硬约束自检

- [x] 不调用公网 LLM / API / SaaS(本地 NLP 模型)
- [x] AI 降级路径完整(ACC-NLP-SLOT-FALLBACK)
- [x] 不出企业内网
- [x] 中文楼栋名 UTF-8 NFC(GLOSS-001 / GLOSS-002 强制 NFC)

## 升档触发自检

- [x] 不跨多个 capability(仅 nlp-command-intake)
- [x] 不调整 NFR 目标值(延迟 / 准确率沿用旧目标)
- [x] 不影响多团队(单团队 1 周完成)

档位 `s` 确认。
