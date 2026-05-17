---
id: add-nlp-intent-slot-pm
schema: pm-driven
artifact: glossary
status: draft
owner: 产品.示例
reviewers:
  - 架构.示例
version: 1
language: zh-CN
change-type: s
scale: small
trace:
  upstream: []
---

# 术语表(s 档示例)

s 档 glossary 选填,本示例补 1-2 条核心术语供下游引用。

## GLOSS-001 主楼

- 中文: 主楼
- 英文: Main Building
- 别名: 总部楼、主大楼
- 编码: BLD-001
- 定义: 园区中心办公主楼,包含 1-15 层。
- 示例: 「帮我看主楼三层」→ slots.building = "GLOSS-001"
- 反例: 「主楼东侧」(不是楼栋名,是方位描述,不进 building 槽位)
- 引用:
  - openspec/changes/add-nlp-intent-slot-pm/requirements.md#REQ-FN-NLP-010
  - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING

## GLOSS-002 B 座

- 中文: B 座
- 英文: Building B
- 别名: 二号楼、二期楼
- 编码: BLD-002
- 定义: 园区第二期办公楼。
- 示例: 「查 B 座工位」→ slots.building = "GLOSS-002"
- 反例: 「B 区」(B 区是停车区,不是办公楼)
- 引用:
  - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
