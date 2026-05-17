## ADDED Requirements

### Requirement: <名>

<!-- 一段描述,使用 SHALL / MUST -->

trace:
  requirement:
    - openspec/changes/<pm-change>-pm/requirements.md#REQ-FN-<MOD>-001
  acceptance:
    - openspec/changes/<pm-change>-pm/acceptance.md#ACC-<MOD>-<指标>
    - openspec/changes/<pm-change>-pm/acceptance.md#ACC-<MOD>-FALLBACK

#### Scenario: happy path

- **WHEN** <触发条件>
- **THEN** <期望结果>
- **AND** <附加断言>

#### Scenario: fallback path

<!-- AI 类必含;非 AI 类必含 error path -->

- **WHEN** <降级触发条件>
- **THEN** <降级行为>
- **AND** <用户感知>

#### Scenario: 性能 / 准确率

<!-- 引用 PM nfr.md / acceptance.md 五字段 -->

- **WHEN** <负载条件>
- **THEN** <metric> <op> <target>
- **AND** <measurement on dataset>

#### Scenario: 边界条件

<!-- extended 必含 -->

- **WHEN** <边界场景>
- **THEN** <期望行为>

## MODIFIED Requirements

<!-- 复制完整原条目后改 -->

## REMOVED Requirements

<!-- 含 Reason + Migration -->
