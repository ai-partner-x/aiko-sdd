---
id: nlp-command-intake-pm
schema: pm-driven
artifact: nfr
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-16
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
    - AGENTS.md
  downstream:
    - openspec/changes/nlp-command-intake-pm/acceptance.md
---

# 非功能目标：NLP 指令入口

## 索引

| ID | 类别 | 度量 | 目标 | 关联验收 |
| :--- | :--- | :--- | :--- | :--- |
| REQ-NFR-PERF-001 | Performance | parse_latency_p95_ms | <= 5000 ms | ACC-NLP-LATENCY |
| REQ-NFR-PERF-002 | Performance | speech_to_text_latency_p95_ms | <= 3000 ms | ACC-NLP-LATENCY |
| REQ-NFR-PERF-003 | Performance | seat_match_latency_p95_ms | <= 3000 ms | ACC-NLP-LATENCY |
| REQ-NFR-PERF-004 | Performance | stat_aggregate_duration_ms | <= 60000 ms | ACC-OBS-TRACE |
| REQ-NFR-PERF-005 | Accuracy | recommend_accuracy | >= 0.95 | ACC-NLP-FALLBACK |
| REQ-NFR-AVAIL-001 | Availability | manual_fallback_availability | 1.0 | ACC-NLP-FALLBACK |
| REQ-NFR-SEC-001 | Security | external_llm_call_count | = 0 | ACC-SEC-NETWORK |
| REQ-NFR-SEC-002 | Security | pii_in_log_count | = 0 | ACC-SEC-NETWORK |
| REQ-NFR-OBS-001 | Observability | trace_id_coverage | = 1.0 | ACC-OBS-TRACE |
| REQ-NFR-OBS-002 | Observability | metric_emission_rate | = 1.0 | ACC-OBS-TRACE |
| REQ-NFR-COMPAT-001 | Compatibility | browser_support_coverage | Chrome>=90, Edge>=90 | ACC-COMPAT-BROWSERS |

---

## REQ-NFR-PERF-001：端到端解析延迟

```yaml
id: REQ-NFR-PERF-001
category: performance
priority: P0
status: draft
owner: 产品.李四
requirements:
  - REQ-FN-NLP-001
acceptance:
  - ACC-NLP-LATENCY
metric: parse_latency_p95_ms
target: <= 5000
unit: ms
measurement: benchmark
dataset: nlp-1000-labeled
baseline: current-manual-form (~92s)
trace:
  upstream:
    - AGENTS.md §Performance Budgets
```

### 说明

文本输入到结构化解析结果返回，端到端 P95 ≤ 5000 ms，对齐 AGENTS.md §Performance Budgets。

---

## REQ-NFR-PERF-002：语音转写延迟

```yaml
id: REQ-NFR-PERF-002
category: performance
priority: P1
status: draft
requirements:
  - REQ-FN-NLP-002
acceptance:
  - ACC-NLP-LATENCY
metric: speech_to_text_latency_p95_ms
target: <= 3000
unit: ms
measurement: benchmark
dataset: nlp-speech-300-labeled
baseline: 0
trace:
  upstream:
    - AGENTS.md §Performance Budgets
```

---

## REQ-NFR-PERF-003：工位匹配延迟（项目级硬约束）

```yaml
id: REQ-NFR-PERF-003
category: performance
priority: P0
status: draft
requirements:
  - REQ-FN-NLP-001
acceptance:
  - ACC-NLP-LATENCY
metric: seat_match_latency_p95_ms
target: "<= 3000"
unit: ms
measurement: benchmark
dataset: seat-match-suite-v1
baseline: 4200
trace:
  upstream:
    - AGENTS.md §Performance Budgets
  downstream:
    - 后续工位推荐 capability(本 change 仅承诺 SLA,不实现)
```

### 说明

NLP 解析结果命中工位查询时,端到端工位匹配 P95 ≤ 3 s,对齐 AGENTS.md §0 项目级硬约束。本 change 不实现匹配引擎,仅作为入口承诺 SLA 与外部 capability 对齐。

---

## REQ-NFR-PERF-004：统计汇总耗时（项目级硬约束）

```yaml
id: REQ-NFR-PERF-004
category: performance
priority: P1
status: draft
acceptance:
  - ACC-OBS-TRACE
metric: stat_aggregate_duration_ms
target: "<= 60000"
unit: ms
measurement: scheduled-job-benchmark
dataset: production-stat-1d
baseline: 180000
trace:
  upstream:
    - AGENTS.md §Performance Budgets
  downstream:
    - 后台统计报表 capability
```

### 说明

NLP 调用日志的离线统计 / 报表汇总耗时 < 1 min(60 000 ms),对齐 AGENTS.md §0 项目级硬约束。

---

## REQ-NFR-PERF-005：推荐准确率（项目级硬约束）

```yaml
id: REQ-NFR-PERF-005
category: accuracy
priority: P1
status: draft
acceptance:
  - ACC-NLP-FALLBACK
metric: recommend_accuracy
target: ">= 0.95"
measurement: offline-eval
dataset: recommend-eval-v1
baseline: 0.86
trace:
  upstream:
    - AGENTS.md §Performance Budgets
  downstream:
    - 工位推荐 capability(本 change 仅承诺 SLA)
```

### 说明

NLP 解析结果驱动的工位推荐离线评估准确率 ≥ 0.95,对齐 AGENTS.md §0 项目级硬约束。本 change 不实现推荐算法,仅承诺入口质量与外部 capability 对齐。

---

## REQ-NFR-AVAIL-001：手动降级可用性

```yaml
id: REQ-NFR-AVAIL-001
category: availability
priority: P0
status: draft
requirements:
  - REQ-FN-NLP-001
  - REQ-FN-NLP-004
acceptance:
  - ACC-NLP-FALLBACK
metric: manual_fallback_availability
target: "= 1.0"
unit: ratio
measurement: chaos-test
dataset: fallback-scenario-suite
baseline: current-manual-form
trace:
  upstream:
    - AGENTS.md §Hard Constraints
```

### 说明

AI 不可用 / 置信度不足 / 多轮补全失败时，必须 100% 降级到表单，不丢失用户输入。

---

## REQ-NFR-SEC-001：网络边界

```yaml
id: REQ-NFR-SEC-001
category: security
priority: P0
status: draft
requirements:
  - REQ-SEC-NLP-001
acceptance:
  - ACC-SEC-NETWORK
metric: external_llm_call_count
target: "= 0"
unit: count
measurement: network-audit
dataset: production-traffic-7d
baseline: "= 0"
hard-constraint: AGENTS.md §Hard Constraints "AI 模型与数据不出企业内网"
```

---

## REQ-NFR-SEC-002：PII 脱敏

```yaml
id: REQ-NFR-SEC-002
category: security
priority: P0
status: draft
requirements:
  - REQ-SEC-NLP-001
acceptance:
  - ACC-SEC-NETWORK
metric: pii_in_log_count
target: "= 0"
unit: count
measurement: log-audit
dataset: production-log-7d
baseline: 0
```

---

## REQ-NFR-OBS-001：trace 覆盖率

```yaml
id: REQ-NFR-OBS-001
category: observability
priority: P0
status: draft
acceptance:
  - ACC-OBS-TRACE
metric: trace_id_coverage
target: "= 1.0"
unit: ratio
measurement: trace-id-presence-check
dataset: production-traffic-1d
baseline: 0.85
trace:
  upstream:
    - AGENTS.md §Ops "跨服务调用必须带 traceId"
```

---

## REQ-NFR-OBS-002：核心埋点采集率

```yaml
id: REQ-NFR-OBS-002
category: observability
priority: P0
status: draft
acceptance:
  - ACC-OBS-TRACE
metric: metric_emission_rate
target: "= 1.0"
unit: ratio
measurement: metric-emission-audit
dataset: production-traffic-1d
baseline: 0.9
```

---

## REQ-NFR-COMPAT-001：浏览器兼容

```yaml
id: REQ-NFR-COMPAT-001
category: compatibility
priority: P0
status: draft
acceptance:
  - ACC-COMPAT-BROWSERS
metric: browser_support_coverage
target: "Chrome >= 90, Edge >= 90"
unit: version
measurement: cross-browser-test
dataset: e2e-suite
baseline: AGENTS.md §Apps / Platform
```

---

## 三档字段使用说明

本 change `scale: medium`，已填全部 core + extended 字段。large 项目需要补 I18N / A11Y 大类。
