---
id: <change-name>
schema: spec-driven
change-type: <s|tech|m|l>
status: draft
owner: 开发.<姓名>
trace:
  upstream:
    - openspec/changes/<feature>-pd/prd.md
    - openspec/changes/<feature>-arch/architecture.md
---

# 开发 · <名称>

> 行为契约（delta）放同包 `specs/<capability>/spec.md`（含 ## ADDED Requirements + #### Scenario，
> 每个 Scenario 用 GIVEN/WHEN/THEN）；本文写方案 / 内部设计 / 任务。

## 1 方案
引用 REQ-*/ACC-*/ARCH-*/ADR-*（不重写），说明本次工程改动 + 影响。

## 2 内部设计
```mermaid
flowchart LR
  A[受理] --> B[队列] --> C[worker]
```
关键决策（仅 capability 内部）：表结构 / 接口 / 并发。引用 ARCH-*/ADR-*。

## 3 任务
- [ ] 1.1 实现（按数据流）
- [ ] 2.1 单元/集成测试（引 spec Scenario 名）
- [ ] 3.1 性能验证（引 ACC-*）
- [ ] 4.1 降级验证（引 ACC-*-FALLBACK）
- [ ] 5.1 灰度与回滚（引 ROLL-*/SOP-*）
