---
package: <change-name 或 PRD-ID>
version: 1.0
status: draft
owner: 架构.<姓名>
reviewer: 产品.<姓名>, 测试.<姓名>
last-reviewed: YYYY-MM-DD
sources:
  - openspec/changes/<name>/nfr.md
  - openspec/changes/<name>/architecture.md
notes: |
  连接 nfr.md (业务侧 NFR 目标) 与 architecture.md (架构实现) 的对账表。
  本文写"实现策略",不写"目标值"。
---

# 质量属性

<!--
职责:
- 每条 QA-* 对应一条或多条 REQ-NFR-*。
- 描述架构层如何实现 NFR 目标,而不是重述目标值。
- 中大型项目必填; 简单项目可在 architecture.md 各章节末尾标注 "implements REQ-NFR-*",省略本文。
-->

## 索引

| ID | 类别 | 关联 NFR | 关联架构 | 实现策略摘要 |
| :--- | :--- | :--- | :--- | :--- |
| QA-PERF-001 | Performance | REQ-NFR-PERF-001 | ARCH-010, ADR-001 | 双模型路由: BERT 热路径 200ms + Qwen 全量 3s |
| QA-AVAIL-001 | Availability | REQ-NFR-AVAIL-001 | ARCH-020 | 三级降级,主路径不依赖 AI |
| QA-SEC-001 | Security | REQ-NFR-SEC-001 | ARCH-040 | 内网模型 + mTLS + 权重 registry |
| QA-OBS-001 | Observability | REQ-NFR-OBS-001 | ARCH-030 | traceId 强制 + ELK + OpenTelemetry |
|  |  |  |  |  |

---

## QA-PERF-001: NLP 解析延迟

```yaml
id: QA-PERF-001
category: performance
related-nfr:
  - REQ-NFR-PERF-001
related-architecture:
  - ARCH-010
  - ADR-001
target-summary: parse_latency_p95_ms <= 5000 (详见 nfr.md)
owner: 架构.李四
```

### 实现策略

- 双模型路由 (ADR-001):
  - 热路径: BERT-base 分类器在 200ms 内出意图,占预算 4% (200/5000)。
  - 全量路径: Qwen2.5-7B int4 + vLLM,目标 P95 3000ms,留 2000ms 余量给上下游。
- 并发: vLLM batch 8,GPU A10 单卡支撑 10 RPS。
- 预算分配 (5s 总预算):
  - ASR (语音转写): 1.5s
  - 模型路由 + 推理: 3.0s
  - 实体抽取 + 后处理: 0.3s
  - 网络与序列化: 0.2s

### 风险与缓解

| 风险 | 影响 | 缓解 |
| :--- | :--- | :--- |
| GPU 资源不足 | 推理延迟超 3s | 队列 + 限流,排队 > 1s 进降级 |
| 长 prompt (> 256 tokens) | Qwen 推理超时 | 输入截断 + 提前告警 |
| ASR 准确率低 | 重试导致总延迟超标 | ASR 失败 1 次后直接降级到手动 |

### 验证方式

- 单点延迟: `bench/nlp_latency.py` (架构层 owner 编写,测试执行)。
- 端到端: 集成压测 50 并发,跟 ACC-NLP-LATENCY 联动。
- 持续: Prometheus `parse_latency_p95_ms` 告警阈值 4500ms。

---

## QA-AVAIL-001: AI 不可用时手动路径必达

```yaml
id: QA-AVAIL-001
category: availability
related-nfr:
  - REQ-NFR-AVAIL-001
related-architecture:
  - ARCH-020
target-summary: manual_fallback_availability == 1.0
owner: 架构.李四
```

### 实现策略

- 三级降级 (ARCH-020):
  - L1: NLP 超时 → 关键词匹配 (本地词表,无 AI 依赖)。
  - L2: 关键词匹配失败 → 自动跳转手动表单。
  - L3: 整个 AI 链路死亡 → 前端直接走纯手动流程,无任何 AI 探测。
- 主路径无 AI 依赖: 业务表单可独立工作,AI 只是加速通道。
- 状态机: AI 子系统状态 (UP/DEGRADED/DOWN) 5s 探测一次,DOWN 后自动切 L3。

### 风险与缓解

| 风险 | 影响 | 缓解 |
| :--- | :--- | :--- |
| L1 词表覆盖不全 | 长尾意图直接跳 L2 | 词表持续维护 + 监控匹配率 |
| 手动表单 UX 差 | 用户放弃 | UX 必须经过 PM Review (不在本架构范围) |

### 验证方式

- 集成测试 `tests/integration/test_nlp_fallback.py` 覆盖 L1/L2/L3 三场景。
- 跟 ACC-NLP-FALLBACK 联动。

---

## QA-OBS-001: 全链路 traceId 覆盖

```yaml
id: QA-OBS-001
category: observability
related-nfr:
  - REQ-NFR-OBS-001
related-architecture:
  - ARCH-030
target-summary: trace_coverage_ratio == 1.0
owner: 架构.李四
```

### 实现策略

- traceId 生成: 前端 UUID v7,API Gateway 拒绝无 traceId 请求 (4xx)。
- 跨服务传递: HTTP `X-Trace-Id` header / gRPC metadata `trace-id`。
- 日志强约束: ELK ingest 拒绝无 traceId 日志条目 (落 dead-letter)。
- OpenTelemetry: span 关联 traceId,生产环境采样 100%。
- 审计: 每天扫描 `ai_parse_log` 表,traceId 缺失率 > 0.1% 告警。

### 风险与缓解

| 风险 | 影响 | 缓解 |
| :--- | :--- | :--- |
| 异步消息丢失 traceId | 链路断裂 | Kafka header 强制 trace-id 字段 |
| 第三方 SDK 不透传 | 跨服务 trace 断 | SDK 适配层补打 |

### 验证方式

- 日志审计脚本 `scripts/audit_trace_coverage.py` 每日跑。
- 跟 ACC-OBS-TRACE-COVERAGE 联动。

---

## QA-<NEXT>: <下一条质量属性>

<!-- 复制上方区块,补全字段。 -->
