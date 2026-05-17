---
id: <change-name>-pm
schema: pm-driven
artifact: acceptance
version: 1
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
last-reviewed: YYYY-MM-DD
language: zh-CN
trace:
  upstream:
    - requirements.md
    - nfr.md
  downstream: []
---

# 验收门禁：<名称>

本文是下游**唯一信任的验收门禁**。
- `specs/**/*.md`、`test-cases.md`、`test-evidence.md` 必须引用 `ACC-*`，不得自造验收标准。
- AI 上线门禁在本文定义；AI 持续运营评估在 `ai-spec.md` 的 `EVAL-*` 定义。

## 索引

| ID | 关联需求 | 类型 | 表达式 | 测量方式 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| ACC-NLP-LATENCY | REQ-FN-NLP-001 | performance | parse_latency_p95_ms <= 5000 | benchmark | draft |
| ACC-NLP-FALLBACK | REQ-FN-NLP-001 | fallback | fallback_path_pass_rate = 1.0 | chaos-test | draft |
| ACC-NLP-ACCURACY | REQ-FN-NLP-001 | accuracy | intent_accuracy >= 0.90 | offline-eval | draft |

---

## ACC-NLP-LATENCY：解析延迟

```yaml
id: ACC-NLP-LATENCY
status: draft
requirements:                      # [core] 必须 trace 到 REQ-*
  - REQ-FN-NLP-001
  - REQ-NFR-PERF-001
type: performance                  # functional | performance | accuracy | security | fallback
expr: parse_latency_p95_ms <= 5000  # [core] 可断言 predicate
metric: parse_latency_p95_ms        # [core] 五字段
target: 5000                        # [core]
unit: ms                            # [core]
measurement: benchmark              # [core]
dataset: nlp-1000-labeled           # [core]
baseline: current-manual-form       # [core]
error-path-criteria:               # [extended] 异常路径通过标准
  - condition: 网络抖动
    expected: 自动降级到表单
  - condition: AI 服务超时
    expected: trigger ACC-NLP-FALLBACK
owner: 产品.<姓名>
trace:
  upstream:
    - REQ-FN-NLP-001
  downstream: []
```

### 输入输出样例（任何 ACC 必填 ≥ 1 条）

```json
{
  "example_id": "EX-NLP-001",
  "input": {
    "text": "帮我申请明天上午北京大厦 3 人会议工位"
  },
  "expected_output": {
    "intent": "seat_apply",
    "entities": {
      "building": "北京大厦",
      "capacity": 3,
      "time": "明天上午"
    },
    "trace_id_required": true
  }
}
```

### 验证方法

- 测量方式：benchmark
- 通过条件：`parse_latency_p95_ms <= 5000`
- 证据落点：`test-evidence.md` 中关联本 `ACC-*`

---

## ACC-NLP-FALLBACK：AI 不可用降级（任何 AI 项目必填）

```yaml
id: ACC-NLP-FALLBACK
status: draft
requirements:
  - REQ-FN-NLP-001
  - REQ-NFR-AVAIL-001
type: fallback                     # AGENTS.md 硬约束
expr: fallback_path_pass_rate == 1.0
metric: fallback_path_pass_rate
target: "= 1.0"
unit: ratio
measurement: chaos-test
dataset: fallback-scenario-suite
baseline: current-manual-form
fallback-conditions:               # AI 不可用的触发条件
  - AI 服务超时 (> 8s)
  - AI 服务返回错误
  - 模型置信度 < 0.6
  - 实体校验失败
expected-behavior:
  - 自动切换到手动表单
  - 保留用户原始输入
  - 记录降级原因日志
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
    "user_input_preserved": "帮我申请工位"
  }
}
```

---

## ACC-NLP-ACCURACY：意图识别准确率

```yaml
id: ACC-NLP-ACCURACY
status: draft
requirements:
  - REQ-FN-NLP-001
type: accuracy
expr: intent_accuracy >= 0.90
metric: intent_accuracy
target: ">= 0.90"
unit: ratio
measurement: offline-eval
dataset: nlp-eval-v1
baseline: 0.0
related-eval:                      # [extended] 关联 ai-spec.md 持续评估
  - EVAL-001
trace:
  upstream:
    - REQ-FN-NLP-001
    - AGENTS.md §Performance Budgets
```

### 样例

```json
{
  "example_id": "EX-ACC-001",
  "input": {
    "dataset": "nlp-eval-v1",
    "sample_count": 1000
  },
  "expected_output": {
    "intent_accuracy": ">= 0.90",
    "per_category_min": ">= 0.85"
  }
}
```

---

## ACC-<NEXT>：<下一条验收>

<!-- 复制上方区块,补全字段。 -->

---

## 三档字段提示

- **core**：ID、关联需求、predicate、五字段（性能 / 准确率 / 安全类）、≥ 1 条样例
- **extended**：异常路径通过标准、测试数据集详细规范、AI fallback ACC 必填
- **full**：多场景组合 ACC、跨需求组合 ACC

## 禁止

- 不复述需求叙述（那是 `requirements.md`）。
- 不写测试执行步骤（那是 `test-cases.md`）。
- 不写实现策略（那是 `design.md`）。
- 不省略 fallback ACC（任何 AI 项目必填）。
