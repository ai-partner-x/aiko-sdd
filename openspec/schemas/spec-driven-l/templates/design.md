---
schema: spec-driven-l
change-type: l
artifact: design
status: draft
owner: 开发.<姓名>
reviewers:
  - 架构.<姓名>
  - 测试.<姓名>
  - 跨业务线.<姓名>
language: zh-CN
trace:
  upstream:
    - proposal.md
    - specs/<capability>/spec.md
    - openspec/changes/<pm-change>-arch/architecture.md
    - openspec/changes/<pm-change>-arch/adr.md
    - openspec/changes/<pm-change>-arch/quality-attributes.md
    - openspec/changes/<pm-change>-pm/product-design.md
---

## 架构引用

- ARCH-<NNN>: <主档架构层>
- ADR-<NNN>: <相关决策(全部列出)>
- QA-<TYPE>-<NNN>: <质量属性映射(全部列出)>
- 改动落点: <分层 + capability>

## Context

## Goals / Non-Goals

**Goals:**

**Non-Goals:**

## 数据流

### 主流程

```mermaid
flowchart LR
  client --> api --> service --> db
```

### 异常流程

```mermaid
flowchart LR
  client -->|超时| circuit-breaker --> fallback
```

### 降级流程

```mermaid
flowchart LR
  ai-service -->|不可用| degradation --> manual-form
```

## 关键决策

### Decision: <名>

- 选择: <方案>
- 理由: <为什么>
- 与 ADR 的边界: <仅 capability 内部>

## 降级实现

- 触发条件: <ACC-*-FALLBACK 引用>
- capability 内实现:
- 用户感知:
- 与其它 capability 联动: <若适用>

## 跨 capability 协作

| 协作 capability | 接口 | 错误传播 | 数据一致性 |
| :--- | :--- | :--- | :--- |

## 可观测性

- 新增 metric:
- 新增日志:
- 新增告警:
- traceId: 链路保留(必填,跨 capability 必须传递)

## 风险与回滚

### 单 capability 回滚

### 全量回滚

### 部分回滚(L 档独有)

<!-- 灰度阶段 X 回滚到阶段 Y,如何避免数据撕裂 -->

## 产品设计约束引用

- DESIGN-<NNN>:
- IA-<NNN>:
- INTERACT-<NNN>:
- INTEG-<NNN>:
- CONSTR-<NNN>:

## AGENTS.md 自检

- [ ] 不调用公网 LLM / API / SaaS
- [ ] AI 服务超时 + 熔断默认 5s
- [ ] AI 降级路径未破坏
- [ ] enterprise-internal-only
- [ ] 中文 UTF-8 NFC
- [ ] traceId 完整
- [ ] 性能预算引用 §Performance Budgets 全部数字
- [ ] 7×24 运行不破坏
- [ ] 数据互通 99% 成功率
- [ ] 跨服务调用带 traceId
