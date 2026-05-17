---
schema: spec-driven-m
change-type: m
artifact: proposal
status: draft
owner: 开发.<姓名>
reviewers:
  - 产品.<姓名>
  - 架构.<姓名>
  - 测试.<姓名>
language: zh-CN
trace:
  upstream:
    - openspec/changes/<pm-change>-pm/vision.md
    - openspec/changes/<pm-change>-pm/requirements.md
    - openspec/changes/<pm-change>-pm/acceptance.md
    - openspec/changes/<pm-change>-arch/architecture.md
    - openspec/changes/<pm-change>-arch/adr.md
---

## Why

<!-- 1-2 句问题陈述,引用 VISION-* / GOAL-* / REQ-* -->

## What Changes

<!-- spec delta 概要 -->

## Capabilities

### New Capabilities

- `<name>`: <描述>

### Modified Capabilities

- `<existing-name>`: <要改的 requirement 名>

## Impact

<!-- 代码、API、依赖、跨服务影响 -->

## 风险与里程碑

- 关联 RISK-*: <引用 PM risks.md>
- 关联 ROLL-*: <引用 PM rollout.md>
- 关键里程碑: <引用 PM vision.md MILE-*>

## AGENTS.md 硬约束自检

- [ ] 不调用公网 LLM / API / SaaS
- [ ] AI 降级路径完整(若 AI)
- [ ] 不出企业内网
- [ ] 中文实体名 UTF-8 NFC
- [ ] 性能预算引用 AGENTS.md §Performance Budgets 数字
- [ ] 数据互通失败可重试 + 可观察
- [ ] 7×24 运行不破坏
- [ ] traceId 链路完整

## 升档触发自检

- [ ] 是否扩散到第二个业务线? <!-- 是 → 升 l -->
- [ ] 是否引入战略级新能力? <!-- 是 → 升 l -->
- [ ] 是否影响多团队并行交付? <!-- 是 → 升 l -->
