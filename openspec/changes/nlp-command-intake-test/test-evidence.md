---
id: nlp-command-intake-test
schema: test-driven
artifact: test-evidence
version: 1
status: ready-to-archive
owner: 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-test/test-cases.md
    - openspec/changes/nlp-command-intake-pm/acceptance.md
  downstream: []
---

# 测试证据:NLP 指令入口(m 档完工样板)

> **状态**:全部 EV 已落实测,可归档。
> **运行环境**:staging-nlp-svc-v1.4.2 + 内网 LLM v3.2 + 内网 FunASR v0.8.1。

## 0. 总览

| EV ID | 关联 TC / ACC | 结果 | 时间窗 |
| :--- | :--- | :---: | :--- |
| EV-PERF-001 | TC-NLP-PERF-001 / ACC-NLP-LATENCY | ✅ | 2026-05-17 22:00-23:00 |
| EV-ACC-001 | TC-NLP-ACC-001 / ACC-NLP-ACCURACY | ✅ | 2026-05-17 22:30 |
| EV-FALLBACK-suite | TC-NLP-FALLBACK-001..005 / ACC-NLP-FALLBACK | ✅ | 2026-05-17 23:00-23:30 |
| EV-MT-001 | TC-NLP-MT-* / ACC-NLP-MULTI-TURN | ✅ | 2026-05-17 23:30 |
| EV-SEC-001 | TC-SEC-NETWORK-001 / ACC-SEC-NETWORK | ✅ | 2026-05-10..17(7d) |
| EV-OBS-001 | TC-OBS-TRACE-001 / ACC-OBS-TRACE | ✅ | 2026-05-17 24h |

整体通过率 6/6。

---

## EV-PERF-001:端到端解析延迟实测

```yaml
id: EV-PERF-001
status: pass
related-tc: TC-NLP-PERF-001
related-acc: ACC-NLP-LATENCY
runner: nlp-perf-bench(wrk2 + 内部 OTel 收集)
ci-run-id: ci-run-9831
environment:
  cluster: staging
  llm: vllm-qwen2.5-14b-instruct
  gpu: A100 80G x 2
  concurrent: 100
  duration: 5min
window: 2026-05-17 22:00-22:05
sample-size: 1024
results:
  p50_ms: 1820
  p95_ms: 4321
  p99_ms: 6982
  error_rate: 0.0008
  trace_id_coverage: 1.0
target:
  p95_ms: "<= 5000"
verdict: pass(P95 4321 <= 5000)
artifacts:
  ci-run-url: ci-run-9831
  dashboard-snapshot: dash-perf-2026-05-17-22-00.png
  raw-log: s3://aiko-perf-logs/staging/2026-05-17/run-9831.json
notes: P95 4.3 s 满足 5 s 预算,留 700 ms 头部容量。
```

---

## EV-ACC-001:意图识别准确率实测

```yaml
id: EV-ACC-001
status: pass
related-tc: TC-NLP-ACC-001
related-acc: ACC-NLP-ACCURACY
runner: ai-eval-pipeline(离线批量推理 + 自动评估脚本)
ci-run-id: ci-run-9832
window: 2026-05-17 22:30
dataset: nlp-eval-v1
sample-size: 1000
results:
  intent_accuracy: 0.928
  per_category:
    seat_apply: 0.943(471/500)
    seat_query: 0.916(229/250)
    seat_cancel: 0.880(220/250)
  entity_f1: 0.892
target:
  intent_accuracy: ">= 0.90"
  per_category:
    seat_apply: ">= 0.92"
    seat_query: ">= 0.88"
    seat_cancel: ">= 0.85"
  entity_f1: ">= 0.85"
verdict: pass(整体 0.928 + 三类全达标 + entity_f1 0.892)
artifacts:
  eval-report: s3://aiko-eval/nlp-eval-v1/run-9832-report.md
notes: |
  与 EVAL-001 完全对齐。seat_cancel 类 0.880 最低但仍达 0.85 门槛,
  与 EVAL-002 持续运营评估一致(将在上线后监控阈值波动)。
```

---

## EV-FALLBACK-suite:5 类降级路径实测

```yaml
id: EV-FALLBACK-suite
status: pass
related-tc:
  - TC-NLP-FALLBACK-001(LLM 超时)
  - TC-NLP-FALLBACK-002(LLM 5xx)
  - TC-NLP-FALLBACK-003(熔断打开)
  - TC-NLP-FALLBACK-004(置信度低)
  - TC-NLP-FALLBACK-005(多轮 3 轮)
related-acc: ACC-NLP-FALLBACK
runner: chaos-test(Toxiproxy 注入 + 自动断言)
ci-run-id: ci-run-9833
window: 2026-05-17 23:00-23:30
results:
  total_scenarios: 5
  passed: 5
  failed: 0
  fallback_path_pass_rate: 1.0
  details:
    - scenario: ai_service_timeout(注入 9s 延迟)
      duration_ms: 8910
      fallback_triggered: true
      user_input_preserved: 申请明天会议工位
      verdict: pass
    - scenario: ai_service_5xx(mock 503)
      duration_ms: 380
      fallback_triggered: true
      verdict: pass
    - scenario: circuit_breaker_open
      first_5_attempts_failed: 5
      6th_attempt_fallback: true
      half_open_recovery_after: 30s
      verdict: pass
    - scenario: low_confidence(mock 0.4)
      fallback_reason: low_confidence
      verdict: pass
    - scenario: multi_turn_exhausted(3 轮未补全)
      fallback_reason: multi_turn_exhausted
      input_preserved_turns: [1, 2, 3]
      verdict: pass
target: "= 1.0"
verdict: pass(5/5 全过)
artifacts:
  chaos-report: s3://aiko-chaos/run-9833.json
```

---

## EV-MT-001:多轮成功率实测

```yaml
id: EV-MT-001
status: pass
related-tc:
  - TC-NLP-MT-001(2 轮成功)
  - TC-NLP-MT-002(用户取消)
  - TC-NLP-MT-003(90s 超时)
  - TC-NLP-MT-004(整体成功率)
related-acc: ACC-NLP-MULTI-TURN
runner: scenario-test
ci-run-id: ci-run-9834
window: 2026-05-17 23:30
dataset: multi-turn-scenario-suite
sample-size: 200
results:
  multi_turn_success_rate: 0.84
  passed: 168/200
  per_subset:
    2_turn_success: 0.92(80/87)
    user_cancel: 1.0(15/15)
    session_timeout: 1.0(13/13)
    edge_cases: 0.71(60/85)
target: ">= 0.80"
verdict: pass(0.84 >= 0.80)
notes: |
  edge_cases 偏低(0.71)是预期,长尾场景多需要 fallback 兜底,
  ACC-NLP-FALLBACK 已覆盖这部分,不影响主路径。
```

---

## EV-SEC-001:7 天网络审计实测

```yaml
id: EV-SEC-001
status: pass
related-tc: TC-SEC-NETWORK-001
related-acc: ACC-SEC-NETWORK
runner: network-audit(K8s NetworkPolicy 日志 + egress firewall)
window: 2026-05-10 00:00 → 2026-05-17 00:00(7d)
total_outbound_calls: 184392
results:
  external_llm_call_count: 0
  pii_in_log_count: 0
  destinations_observed:
    - dify-internal.aiko(95%)
    - funasr-internal.aiko(3%)
    - seat-dictionary-internal.aiko(1%)
    - redis-internal.aiko(1%)
  public_endpoint_attempts: 0
target:
  external_llm_call_count: "= 0"
  pii_in_log_count: "= 0"
verdict: pass(双 0)
artifacts:
  audit-report: s3://aiko-sec/audit/2026-05-10-to-17.json
hard-constraint: AGENTS.md §Hard Constraints "AI 模型与数据不出企业内网" — 通过
```

---

## EV-OBS-001:trace / metric 覆盖率实测

```yaml
id: EV-OBS-001
status: pass
related-tc: TC-OBS-TRACE-001
related-acc: ACC-OBS-TRACE
runner: trace-audit(OpenTelemetry collector 抽样)
window: 2026-05-17 00:00-23:59(1d)
sample-size: 12048(随机抽样自 122340 总调用)
results:
  trace_id_coverage: 1.0
  metric_emission_rate: 1.0
  missing_trace_count: 0
  missing_metric_count: 0
target:
  trace_id_coverage: "= 1.0"
  metric_emission_rate: "= 1.0"
verdict: pass(双 1.0)
artifacts:
  audit-report: s3://aiko-obs/trace-audit-2026-05-17.json
```

---

## 1. 准确率聚合(关联 ACC-NLP-ACCURACY)

详见 EV-ACC-001。整体 intent_accuracy 0.928,所有类别达标。

## 2. 上线 / 回滚记录

```yaml
deployment:
  staging-deploy:
    - 2026-05-17 18:00(commit 4d3c8f1)
    - 2026-05-17 21:00(commit 7a8b2e3,bug fix - 字典缓存 race)
  production-deploy: 待 stage 1 灰度通过(2026-07-01 启动)
rollback-tested: true
  scenario: tasks.md §10.1 演练
  result: kubectl rollout undo + curl /actuator/health 仍 200
  duration: 4m20s(目标 < 5min)
```

## 3. 归档前 checklist

```text
[x] EV-PERF-001 verdict = pass(P95 4.3s)
[x] EV-ACC-001 verdict = pass(整体 0.928,各类达标)
[x] EV-FALLBACK-suite verdict = pass(5/5,fallback_path_pass_rate == 1.0)
[x] EV-MT-001 verdict = pass(0.84 >= 0.80)
[x] EV-SEC-001 verdict = pass(7d 审计 双 0)
[x] EV-OBS-001 verdict = pass(trace 1.0 / metric 1.0)
[x] tasks.md 全部勾完(对应开发包 nlp-command-intake/tasks.md)
[x] review-log.md 升降档 / SKIPPED 决策已记录
[x] AGENTS.md 硬约束实测通过(NFC + 内网 + 降级 + PII mask + 5 项目级数字)
```

跑 `AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh` 应通过(m 档全 EV 落实测)。

## 禁止

- 不修改 ACC-* / TC-* 标准(标准变更需要回头改 PM / test-cases)
- 不重写需求或场景(归 requirements.md / specs)
