---
package: <change-name 或 PRD-ID>
version: 1.0
status: draft
owner: 架构.<姓名>
reviewer: 产品.<姓名>, 开发.<姓名>, 测试.<姓名>
last-reviewed: YYYY-MM-DD
sources:
  - openspec/changes/<name>/architecture.md
notes: |
  架构决策记录。每条 ADR 四段式: Context / Options / Decision / Consequences。
---

# 架构决策记录

<!--
触发 ADR 的情况:
- 选型决策 (框架/库/服务)。
- 跨 capability 接口约定。
- 降级、熔断、缓存、限流策略选择。
- 数据存储与索引方案。
- 任何"将来要后悔的决策"。

不进 ADR:
- capability 内部实现细节。
- 业务规则。
- 验收门禁。
-->

## 索引

| ID | 标题 | 状态 | 日期 | 决策者 | 替代 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| ADR-001 | NLP 模型本地化选型 | accepted | YYYY-MM-DD | 架构.李四, 算法.赵六 | — |
| ADR-002 | 向量库选型 (Milvus vs Qdrant) | accepted | YYYY-MM-DD | 架构.李四 | — |
| ADR-003 | Kafka topic 命名与环境前缀 | accepted | YYYY-MM-DD | 架构.李四, 运维.周七 | — |
|  |  |  |  |  |  |

---

## ADR-001: NLP 模型本地化选型

```yaml
id: ADR-001
title: NLP 模型本地化选型
status: accepted               # proposed | accepted | deprecated | superseded
date: YYYY-MM-DD
deciders:
  - 架构.李四
  - 算法.赵六
supersedes: []
superseded-by: null
related-requirements:
  - REQ-FN-NLP-001
  - REQ-NFR-SEC-001
related-architecture:
  - ARCH-010
  - ARCH-040
```

### Context

PRD 要求 NLP 指令解析在 5s 内返回,准确率 ≥ 0.90,且 AGENTS.md 硬约束"模型与数据不出企业内网"。
需要在 (a) 自建本地大模型推理 (b) 微调小模型 (c) 公网 LLM 三种方案中选型。

### Options

| 方案 | 优点 | 缺点 | 成本 | 风险 |
| :--- | :--- | :--- | :--- | :--- |
| A. 本地大模型 (Qwen2.5-7B int4) | 私有化,可控,准确率高 | 显存占用,需 GPU | 高 (单卡 A10) | 推理延迟可能 > 3s |
| B. 微调小模型 (BERT-base + intent head) | 延迟低,显存小 | 准确率上限低,需标注 | 中 | 长尾意图召回差 |
| C. 公网 LLM (OpenAI/Claude) | 准确率最高,无运维 | **违反 §Hard Constraints,禁止** | 中 | **PR 必拒** |

### Decision

选 **方案 A: Qwen2.5-7B int4 本地推理**,辅以 方案 B 作为热路径优化:

- 主路径: Qwen2.5-7B int4 量化,vLLM 推理,GPU A10,目标 P95 延迟 3s。
- 热路径: 高频意图 (申请/查询/释放) 用 BERT-base 分类器在 200ms 内出意图,
  仅当置信度 < 0.85 时调用大模型。

### Consequences

正面:
- 满足 §Hard Constraints (内网 + 自有模型)。
- 高频意图延迟显著降低 (200ms vs 3s)。
- 准确率有微调空间。

负面:
- 运维复杂度增加: 双模型 + 路由策略。
- 显存占用增加 (vLLM + BERT 双驻留)。
- 微调小模型需要持续标注数据,标注成本归算法侧。

后续动作:
- ADR-002 决定向量库 (RAG 需要)。
- ADR-004 (待提) 决定模型权重 registry。
- 算法侧建立 nlp-1000-labeled 数据集 (ACC-NLP-ACCURACY 依赖)。

---

## ADR-<NEXT>: <下一条决策>

```yaml
id: ADR-<NEXT>
title: <标题>
status: proposed
date: YYYY-MM-DD
deciders:
  - <姓名>
supersedes: []
superseded-by: null
related-requirements: []
related-architecture: []
```

### Context

<!-- 决策背景、约束、相关需求。 -->

### Options

| 方案 | 优点 | 缺点 | 成本 | 风险 |
| :--- | :--- | :--- | :--- | :--- |
|  |  |  |  |  |

### Decision

<!-- 选定方案 + 理由。 -->

### Consequences

<!-- 正面后果、负面后果、后续动作。 -->
