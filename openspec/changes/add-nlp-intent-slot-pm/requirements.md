---
id: add-nlp-intent-slot-pm
schema: pm-driven
artifact: requirements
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
  upstream: []
  downstream:
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md
    - openspec/changes/add-nlp-intent-slot/proposal.md
---

# 功能需求(s 档 PM 最小集示例)

本文是 s 档示例,仅写 requirements + acceptance + glossary,跳过 vision/stories/nfr/product-design/risks/rollout(参 [docs/agile-tiers.md](../../docs/agile-tiers.md))。
本次 change 不改 NFR 数字,故 nfr.md 触发条件未成立,留 SKIPPED-CONDITIONAL(在本目录的 README 或 review-log 备案)。
本次 change 涉及 AI 意图识别能力扩展,因此触发 ai-spec.md 必填(本示例为节省篇幅简化合并到 requirements 的 AI-Boundary 字段;实际 s 档应单独写 ai-spec.md)。

## REQ-FN-NLP-010 楼栋筛选槽位识别

```yaml
id: REQ-FN-NLP-010
category: functional
priority: P1
status: draft
owner: 产品.示例
acceptance:
  - ACC-NLP-SLOT-BUILDING
  - ACC-NLP-SLOT-FALLBACK
non-goals:
  - 不识别楼层级筛选(留给 REQ-FN-NLP-011)
  - 不自动下单
ai-boundary:
  enabled: true
  allowed:
    - 楼栋名实体抽取
    - 中文别名映射(如「主楼」→ "GLOSS-001 主楼")
  forbidden:
    - 调用公网 LLM
    - 自动确认用户没说的楼栋
  fallback: 未识别时回退到全局列表查询
  deployment-boundary:
    network: enterprise-internal-only
trace:
  glossary:
    - openspec/changes/add-nlp-intent-slot-pm/glossary.md#GLOSS-001
```

系统在用户语音或文本指令中识别「楼栋」实体并填充到意图槽位 `building`;置信度 < 0.6 时降级到「展示全部楼栋列表供用户选择」的手动路径。完整行为契约见 specs/nlp-command-intake/spec.md;验收门禁 ACC-NLP-SLOT-BUILDING 与 ACC-NLP-SLOT-FALLBACK。

升档触发自检(若任一命中需升 m):

- [ ] 是否调整 NFR 数字(延迟 / 准确率)? 否
- [ ] 是否跨多个 capability? 否(仅 NLP)
- [ ] 是否影响多个团队? 否
