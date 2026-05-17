---
schema: spec-driven-s
change-type: s
artifact: proposal
status: draft
owner: 开发.<姓名>
reviewers:
  - 产品.<姓名>
  - 测试.<姓名>
language: zh-CN
trace:
  upstream:
    - openspec/changes/<pm-change>-pm/requirements.md
    - openspec/changes/<pm-change>-pm/acceptance.md
---

## Why

<!-- 1-2 句问题陈述,引用上游 REQ-* / ACC- ID -->

## What Changes

<!-- spec delta 概要,列出本次会动哪些 ADDED / MODIFIED / REMOVED requirements -->

## Capabilities

### New Capabilities

- `<name>`: <描述>

### Modified Capabilities

- `<existing-name>`: <要改的 requirement 名>

## Impact

<!-- 影响的代码、API、依赖。1-3 行 -->

## AGENTS.md 硬约束自检

- [ ] 不调用公网 LLM / API / SaaS
- [ ] 不破坏 AI 降级路径(若涉及 AI)
- [ ] 不出企业内网
- [ ] 中文实体名 UTF-8 NFC(若涉及中文)

## 升档触发自检

- [ ] 是否跨多个 capability? <!-- 是 → 升 m -->
- [ ] 是否调整 NFR 目标值? <!-- 是 → 升 m -->
- [ ] 是否影响多个团队? <!-- 是 → 升 m -->
