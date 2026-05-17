---
schema: spec-driven-l
change-type: l
artifact: proposal
status: draft
owner: 开发.<姓名>
reviewers:
  - 产品.<姓名>
  - 架构.<姓名>
  - 测试.<姓名>
  - 业务负责人.<姓名>
language: zh-CN
trace:
  upstream:
    - openspec/changes/<pm-change>-pm/vision.md
    - openspec/changes/<pm-change>-pm/stories.md
    - openspec/changes/<pm-change>-pm/requirements.md
    - openspec/changes/<pm-change>-pm/nfr.md
    - openspec/changes/<pm-change>-pm/acceptance.md
    - openspec/changes/<pm-change>-pm/product-design.md
    - openspec/changes/<pm-change>-pm/risks.md
    - openspec/changes/<pm-change>-pm/rollout.md
    - openspec/changes/<pm-change>-pm/glossary.md
    - openspec/changes/<pm-change>-pm/ai-spec.md   # AI 项目
    - openspec/changes/<pm-change>-arch/architecture.md
    - openspec/changes/<pm-change>-arch/adr.md
    - openspec/changes/<pm-change>-arch/quality-attributes.md
change-control:
  ticket-id: <变更单 ID>
  approval-status: pending | approved
---

## Why

<!-- 1-3 句问题陈述,引用 VISION-* / GOAL-* / PERSONA-* / SCOPE-* -->

## What Changes

<!-- spec delta 概要 + 跨业务线影响图 -->

```mermaid
flowchart LR
  capA --> capB
  capB --> capC
```

## Capabilities

### New Capabilities

- `<name>`: <描述>(责任团队 / 业务线)

### Modified Capabilities

- `<existing-name>`: <要改的 requirement 名>(责任团队 / 业务线)

## Impact

### 代码 / API / 依赖

- <列表>

### 跨服务影响

| 服务 | 影响 | 对接团队 |
| :--- | :--- | :--- |

### 跨团队协作

| 团队 | 协作内容 | 接口约定 | 时间窗 |
| :--- | :--- | :--- | :--- |

## 风险与里程碑

- 价值风险 RISK-V-*: <引用>
- 可用性风险 RISK-U-*: <引用>
- 可行性风险 RISK-F-*: <引用>
- 商业可行性风险 RISK-B-*: <引用>
- 关键假设 ASSUM-*: <引用>
- 关键依赖 DEP-*: <引用>
- 灰度阶段 ROLL-*: <引用全阶段>
- 关键里程碑 MILE-*: <引用>

## AGENTS.md 硬约束自检

- [ ] 不调用公网 LLM / API / SaaS
- [ ] AI 降级路径完整
- [ ] 不出企业内网
- [ ] 中文实体名 UTF-8 NFC
- [ ] 性能预算引用 §Performance Budgets:指令 ≤ 5s / 工位 ≤ 3s / 统计 < 1min / 意图 ≥ 90% / 推荐 ≥ 95%
- [ ] 数据互通失败可重试 + 可观察(99% 成功率)
- [ ] 7×24 运行不破坏
- [ ] traceId 链路完整

## 变更单

- 变更单 ID: <填写>
- 批准状态: <pending / approved>
- 灰度计划: <引用 rollout.md>
- 验收报告: <引用,approved 后必填>
