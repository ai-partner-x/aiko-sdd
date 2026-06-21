---
id: <change-name>-arch
schema: arch-driven
change-type: <tech|m|l>
status: draft
owner: 架构.<姓名>
trace:
  upstream:
    - openspec/changes/<feature>-pd/prd.md
---

# 架构 · <名称>

## 系统目标
引用上游 REQ-*/ACC-*/GOAL-*（不重写，只引 ID）。

### ARCH-001 系统分层（layering）
```mermaid
graph TD
  FE[前端] --> BE[后端] --> DB[(数据)]
```
关键边界：哪些本架构定义、哪些是 capability 内部。引用 REQ-*/REQ-NFR-*。

### ARCH-010 跨服务集成（integration）
```mermaid
sequenceDiagram
  participant FE
  FE->>BE: 请求
```

### ADR-001 <决策标题>
- **Context**：<背景/约束>
- **Options**：A（优/缺/成本）｜ B（优/缺/成本）
- **Decision**：选 <方案> + 理由
- **Consequences**：<正负后果>
引用 REQ-*/REQ-NFR-*。
