---
schema: spec-driven-m
change-type: m
artifact: design
status: draft
owner: 开发.<姓名>
reviewers:
  - 架构.<姓名>
  - 测试.<姓名>
language: zh-CN
trace:
  upstream:
    - proposal.md
    - specs/<capability>/spec.md
    - openspec/changes/<pm-change>-arch/architecture.md
    - openspec/changes/<pm-change>-arch/adr.md
---

## 架构引用

- ARCH-<NNN>: <引用主档架构层>
- ADR-<NNN>: <引用相关决策>
- QA-<TYPE>-<NNN>: <若有质量属性映射>
- 本次改动落点: <分层位置>

## Context

<!-- 当前状态、约束、本次改动覆盖范围 -->

## Goals / Non-Goals

**Goals:**

- <设计目标 1>
- <设计目标 2>

**Non-Goals:**

- <显式不做 1>
- <显式不做 2>

## 数据流

```mermaid
flowchart LR
  client --> api --> service --> db
```

## 关键决策(capability 内部)

### Decision: <名>

- 选择: <方案>
- 理由: <为什么>
- 与 ADR 的边界: <仅 capability 内部,跨 capability 走 ADR>

## 降级实现

<!-- 引用 PM ai-spec GUARD- / acceptance ACC--FALLBACK -->

- 触发条件: <见 ACC--FALLBACK>
- capability 内实现:<本 capability 怎么落地降级>
- 用户感知: <UI / 错误码 / 提示>

## 可观测性

- 新增 metric: <名 + 单位>
- 新增日志: <字段>
- 新增告警: <阈值 + 接收人>
- traceId: 链路保留(必填)

## 风险与回滚

- capability 级回滚步骤: <一行命令>
- 回滚验证: <怎么确认回滚成功>

## 产品设计约束引用

<!-- 若启用 product-design.md -->

- DESIGN-<NNN>: <原型链接>
- INTERACT-<NNN>: <交互行为约束>
- CONSTR-<NNN>: <已知技术约束>

## AGENTS.md 自检

- [ ] 不调用公网 LLM / API / SaaS
- [ ] AI 服务超时 + 熔断默认 5s
- [ ] AI 降级路径未破坏
- [ ] enterprise-internal-only
- [ ] 中文 UTF-8 NFC
- [ ] traceId 完整
- [ ] 性能预算引用 §Performance Budgets
- [ ] 7×24 运行不破坏
