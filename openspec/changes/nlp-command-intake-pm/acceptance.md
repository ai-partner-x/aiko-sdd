---
id: nlp-command-intake-pm
schema: pm-driven
artifact: acceptance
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
    - openspec/changes/nlp-command-intake-pm/nfr.md
    - openspec/changes/nlp-command-intake-pm/ai-spec.md
  downstream: []
---

# 验收门禁：NLP 指令入口

## 索引

| ID | 关联需求 | 类型 | 表达式 | 测量方式 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| ACC-NLP-LATENCY | REQ-FN-NLP-001, REQ-NFR-PERF-001 | performance | parse_latency_p95_ms <= 5000 | benchmark | draft |
| ACC-NLP-ACCURACY | REQ-ALG-NLP-001 | accuracy | intent_accuracy >= 0.90 | offline-eval | draft |
| ACC-NLP-FALLBACK | REQ-FN-NLP-001, REQ-NFR-AVAIL-001 | fallback | fallback_path_pass_rate == 1.0 | chaos-test | draft |
| ACC-NLP-MULTI-TURN | REQ-FN-NLP-004 | functional | multi_turn_success_rate >= 0.80 | scenario-test | draft |
| ACC-SEC-NETWORK | REQ-SEC-NLP-001, REQ-NFR-SEC-001 | security | external_llm_call_count == 0 | network-audit | draft |
| ACC-OBS-TRACE | REQ-NFR-OBS-001 | observability | trace_id_coverage == 1.0 | trace-audit | draft |
| ACC-COMPAT-BROWSERS | REQ-NFR-COMPAT-001 | compatibility | e2e_pass_rate >= 1.0 (Chrome/Edge ≥ 90) | cross-browser-e2e | draft |

---

## ACC-NLP-LATENCY：端到端解析延迟

```yaml
id: ACC-NLP-LATENCY
status: draft
requirements:
  - REQ-FN-NLP-001
  - REQ-NFR-PERF-001
type: performance
expr: parse_latency_p95_ms <= 5000
metric: parse_latency_p95_ms
target: "<= 5000"
unit: ms
measurement: benchmark
dataset: nlp-1000-labeled
baseline: current-manual-form
error-path-criteria:
  - condition: 网络抖动 (200-500ms 延迟)
    expected: 端到端 P95 仍 <= 6000 ms
  - condition: AI 服务超时 (> 8s)
    expected: 触发 ACC-NLP-FALLBACK
owner: 产品.李四
trace:
  upstream:
    - REQ-FN-NLP-001
    - REQ-NFR-PERF-001
```

### 输入输出样例

```json
{
  "example_id": "EX-LAT-001",
  "input": {
    "text": "帮我申请明天上午北京大厦 3 人会议工位"
  },
  "expected_output": {
    "intent": "seat_apply",
    "entities": {
      "building": "北京大厦",
      "capacity": 3,
      "time": "明天上午",
      "purpose": "会议"
    },
    "confidence": ">= 0.85",
    "latency_ms": "<= 5000",
    "trace_id_required": true
  }
}
```

### 验证方法

- benchmark 工具：内部 NLP 压测套件
- 数据集：`nlp-1000-labeled`（与训练集严格隔离）
- 通过条件：P95 ≤ 5000 ms 且 trace_id 100% 覆盖
- 证据落点：`test-evidence.md` 中关联 `ACC-NLP-LATENCY`

---

## ACC-NLP-ACCURACY：意图识别准确率

```yaml
id: ACC-NLP-ACCURACY
status: draft
requirements:
  - REQ-ALG-NLP-001
  - REQ-FN-NLP-001
type: accuracy
expr: intent_accuracy >= 0.90
metric: intent_accuracy
target: ">= 0.90"
unit: ratio
measurement: offline-eval
dataset: nlp-eval-v1
baseline: 0
per-category-min:
  seat_apply: 0.92
  seat_query: 0.88
  seat_cancel: 0.85
related-eval:
  - EVAL-001
  - EVAL-002
trace:
  upstream:
    - REQ-ALG-NLP-001
    - AGENTS.md §Performance Budgets
```

### 输入输出样例

```json
{
  "example_id": "EX-ACC-001",
  "input": {
    "dataset": "nlp-eval-v1",
    "sample_count": 1000
  },
  "expected_output": {
    "intent_accuracy": ">= 0.90",
    "per_category": {
      "seat_apply": ">= 0.92",
      "seat_query": ">= 0.88",
      "seat_cancel": ">= 0.85"
    }
  }
}
```

---

## ACC-NLP-FALLBACK：AI 不可用降级（任何 AI 项目必填）

```yaml
id: ACC-NLP-FALLBACK
status: draft
requirements:
  - REQ-FN-NLP-001
  - REQ-FN-NLP-002
  - REQ-FN-NLP-004
  - REQ-NFR-AVAIL-001
type: fallback
expr: fallback_path_pass_rate == 1.0
metric: fallback_path_pass_rate
target: "= 1.0"
unit: ratio
measurement: chaos-test
dataset: fallback-scenario-suite
baseline: current-manual-form
fallback-conditions:
  - AI 服务超时 (> 8s)
  - AI 服务返回 5xx
  - 模型置信度 < 0.6
  - 实体校验失败 (字典回查不通过)
  - 多轮补全 > 3 轮仍未完成
  - 单次会话 > 90 秒
expected-behavior:
  - 自动切换到手动表单
  - 保留用户原始输入
  - 记录降级原因日志 (含 trace_id)
  - 上报降级指标
related-guard:
  - GUARD-001
trace:
  upstream:
    - REQ-FN-NLP-001
    - REQ-NFR-AVAIL-001
    - AGENTS.md §Hard Constraints
```

### 样例

```json
{
  "example_id": "EX-FB-001",
  "input": {
    "scenario": "ai_service_timeout",
    "user_input": "帮我申请工位"
  },
  "expected_output": {
    "fallback_triggered": true,
    "fallback_reason": "ai_service_timeout",
    "next_screen": "manual_form",
    "user_input_preserved": "帮我申请工位",
    "trace_id_logged": true
  }
}
```

---

## ACC-NLP-MULTI-TURN：多轮补全成功率

```yaml
id: ACC-NLP-MULTI-TURN
status: draft
requirements:
  - REQ-FN-NLP-004
  - REQ-FN-NLP-003
type: functional
expr: multi_turn_success_rate >= 0.80
metric: multi_turn_success_rate
target: ">= 0.80"
unit: ratio
measurement: scenario-test
dataset: multi-turn-scenario-suite
baseline: 0
error-path-criteria:
  - condition: 用户中途取消
    expected: 释放会话,无残留状态
  - condition: 3 轮补全未完成
    expected: 触发 ACC-NLP-FALLBACK
trace:
  upstream:
    - REQ-FN-NLP-004
```

### 样例

```json
{
  "example_id": "EX-MT-001",
  "input": {
    "turn_1": "申请明天会议工位",
    "missing_entity": "building"
  },
  "expected_output": {
    "system_question": "请问在哪个楼栋?",
    "turn_2": "北京大厦",
    "completed": true,
    "turn_count": 2
  }
}
```

---

## ACC-SEC-NETWORK：网络边界

```yaml
id: ACC-SEC-NETWORK
status: draft
requirements:
  - REQ-SEC-NLP-001
  - REQ-NFR-SEC-001
  - REQ-NFR-SEC-002
type: security
expr: external_llm_call_count == 0 AND pii_in_log_count == 0
metric: external_llm_call_count
target: "= 0"
unit: count
measurement: network-audit
dataset: production-traffic-7d
baseline: "= 0"
hard-constraint: AGENTS.md §Hard Constraints
trace:
  upstream:
    - REQ-SEC-NLP-001
    - AGENTS.md §Hard Constraints
```

### 样例

```json
{
  "example_id": "EX-SEC-001",
  "input": {
    "scenario": "network_audit",
    "window": "7d"
  },
  "expected_output": {
    "external_llm_call_count": 0,
    "pii_in_log_count": 0,
    "all_calls_within_enterprise_network": true
  }
}
```

---

## ACC-OBS-TRACE：trace 覆盖率

```yaml
id: ACC-OBS-TRACE
status: draft
requirements:
  - REQ-NFR-OBS-001
  - REQ-NFR-OBS-002
type: observability
expr: trace_id_coverage == 1.0 AND metric_emission_rate == 1.0
metric: trace_id_coverage
target: "= 1.0"
unit: ratio
measurement: trace-audit
dataset: production-traffic-1d
baseline: 0.85
trace:
  upstream:
    - REQ-NFR-OBS-001
    - AGENTS.md §Ops
```

### 样例

```json
{
  "example_id": "EX-OBS-001",
  "input": {
    "scenario": "trace_audit",
    "window": "1d"
  },
  "expected_output": {
    "trace_id_coverage": 1.0,
    "metric_emission_rate": 1.0,
    "sampled_calls": 10000,
    "missing_trace_count": 0
  }
}
```

---

## ACC-COMPAT-BROWSERS:浏览器兼容

```yaml
id: ACC-COMPAT-BROWSERS
status: draft
requirements:
  - REQ-NFR-COMPAT-001
type: compatibility
expr: e2e_pass_rate == 1.0 (Chrome >= 90 AND Edge >= 90)
metric: e2e_cross_browser_pass_rate
target: "= 1.0"
unit: ratio
measurement: cross-browser-e2e
dataset: e2e-suite-v1
baseline: 0
trace:
  upstream:
    - REQ-NFR-COMPAT-001
```

### 验证方法

跑 e2e-suite-v1 在 Chrome ≥ 90 与 Edge ≥ 90 上,通过率必须 100%。其他浏览器为兼容性观测,不计入门禁。

---

## 验收门禁与 AI 评估的关系

- 本文 `ACC-NLP-ACCURACY` 是**上线门禁**（必过）。
- `ai-spec.md EVAL-001` 与本 ACC 同步（一份指标，两个视角）。
- `ai-spec.md EVAL-002` 是**持续运营评估**（上线后看），不在本文。
- 上线后若 `EVAL-002` 触发 `regression-thresholds`，按 `rollout.md SOP-001` 回滚。

## 禁止

- 不复述需求叙述（在 `requirements.md`）。
- 不写测试执行步骤（在 `test-cases.md`）。
- 不写实现策略（在 `design.md`）。
