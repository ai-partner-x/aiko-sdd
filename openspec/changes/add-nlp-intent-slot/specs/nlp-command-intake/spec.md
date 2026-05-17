## ADDED Requirements

### Requirement: 楼栋槽位抽取

系统 SHALL 在 NLP 意图识别中识别楼栋实体并填充到 `slots.building`,采用 `GLOSS-*` 编码而非自由文本。
系统 MUST 在置信度 < 0.6 时降级到展示全部楼栋列表的手动路径。

trace:
  requirement:
    - openspec/changes/add-nlp-intent-slot-pm/requirements.md#REQ-FN-NLP-010
  acceptance:
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-FALLBACK
  glossary:
    - openspec/changes/add-nlp-intent-slot-pm/glossary.md#GLOSS-001
    - openspec/changes/add-nlp-intent-slot-pm/glossary.md#GLOSS-002

#### Scenario: happy path 标准楼栋名

- **GIVEN** 工位字典已加载主楼(GLOSS-001),NLP 服务可用
- **WHEN** 用户输入 "帮我看主楼三层有没有空位"
- **THEN** `slots.building` 填充为 "GLOSS-001"
- **AND** `slots.floor` 填充为 3
- **AND** 抽取置信度 >= 0.92

#### Scenario: happy path 别名楼栋名

- **GIVEN** 工位字典中 "总部楼" 是 GLOSS-001 的别名
- **WHEN** 用户输入 "总部楼有空位吗"(GLOSS-001 别名)
- **THEN** `slots.building` 填充为 "GLOSS-001"
- **AND** 抽取置信度 >= 0.85

#### Scenario: fallback path 低置信度

- **GIVEN** 用户输入文本不含可识别楼栋名
- **WHEN** 用户输入 "帮我看那个楼"
- **AND** 抽取置信度 < 0.6
- **THEN** `slots.building` 留空
- **AND** 系统返回 fallback 标志,前端展示全部楼栋列表
- **AND** 用户感知:UI 提示 "未识别到具体楼栋,请选择"
