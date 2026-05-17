## ADDED Requirements

### Requirement: <名>

<!-- 一段描述,使用 SHALL / MUST -->

trace:
  requirement:
    - openspec/changes/<pm-change>-pm/requirements.md#REQ-FN-<MOD>-001
  acceptance:
    - openspec/changes/<pm-change>-pm/acceptance.md#ACC-<MOD>-<指标>
    - openspec/changes/<pm-change>-pm/acceptance.md#ACC-<MOD>-FALLBACK
  story:
    - openspec/changes/<pm-change>-pm/stories.md#STORY-001
  guard:
    - openspec/changes/<pm-change>-pm/ai-spec.md#GUARD-001     # AI 项目

#### Scenario: happy path

- **WHEN** <触发条件>
- **THEN** <期望结果>
- **AND** <附加断言>

#### Scenario: fallback path

- **WHEN** <降级触发条件>
- **THEN** <降级行为>
- **AND** <用户感知>

#### Scenario: 性能 / 准确率

- **WHEN** <负载条件>
- **THEN** <metric> <op> <target>
- **AND** measurement on <dataset> with baseline <baseline>

#### Scenario: 边界条件

- **WHEN** <边界场景>
- **THEN** <期望行为>

#### Scenario: 失败模式

<!-- AI 必含,引用 GUARD- -->

- **WHEN** <失败条件>(对应 GUARD-NNN.failure-mode)
- **THEN** <置信度档行为>(low / medium / high 三档)
- **AND** <fallback 链路>

#### Scenario: 跨 capability 协作

<!-- L 档必填 -->

- **GIVEN** capability A 处于 <状态>
- **WHEN** capability B 调用 <接口>
- **THEN** <错误传播 / 数据一致性约束>

#### Scenario: 多触发条件组合

<!-- L 档完整决策矩阵 -->

- **GIVEN** <条件 1> AND <条件 2>
- **WHEN** <触发>
- **THEN** <分支期望>

## MODIFIED Requirements

<!-- 复制完整原条目后改 -->

## REMOVED Requirements

<!-- 含 Reason + Migration -->
