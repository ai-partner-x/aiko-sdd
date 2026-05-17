---
package: <change-name 或 PRD-ID>
version: 1.0
status: draft
owner: 测试.<姓名>
reviewer: 产品.<姓名>, 架构.<姓名>, 开发.<姓名>
last-reviewed: YYYY-MM-DD
sources:
  - openspec/changes/<name>/acceptance.md
  - openspec/changes/<name>/test-cases.md
notes: |
  测试执行证据总账。归档前所有 ACC-* 必须 status == pass。
---

# 测试证据

<!--
- 每条 ACC-* 都有对应条目。
- 实测值、通过/失败、证据文件路径、commit/build 必填。
- 失败必须填阻塞原因,change 不允许归档。
-->

## 总览

| ACC-ID | 关联 TC | 实测值 | 目标 | 状态 | 跑测日期 | 跑测人 | Build/Commit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ACC-NLP-LATENCY | TC-NLP-001, TC-NLP-004 | P95=3820ms | <=5000ms | pass | YYYY-MM-DD | 测试.王五 | abc1234 |
| ACC-NLP-ACCURACY | TC-NLP-002 | 0.924 | >=0.90 | pass | YYYY-MM-DD | 算法.赵六 | abc1234 |
| ACC-NLP-FALLBACK | TC-NLP-003 | 1.0 (3/3 场景) | ==1.0 | pass | YYYY-MM-DD | 测试.王五 | abc1234 |
| ACC-OBS-TRACE-COVERAGE | TC-OBS-001 | 0.998 | >=1.0 | **fail** | YYYY-MM-DD | 测试.王五 | abc1234 |
|  |  |  |  |  |  |  |  |

**归档门禁**: 所有 ACC-* status == pass。任何 fail 阻塞归档。

---

## ACC-NLP-LATENCY: NLP 解析延迟

```yaml
acceptance-id: ACC-NLP-LATENCY
related-tcs:
  - TC-NLP-001
  - TC-NLP-004
target: parse_latency_p95_ms <= 5000
measured: 3820
unit: ms
status: pass                # pass | fail | blocked | skipped
run-date: YYYY-MM-DD
run-by: 测试.王五
build: abc1234
data-set: nlp-1000-labeled (snapshot 2026-05-10)
evidence-files:
  - test-evidence/ACC-NLP-LATENCY-2026-05-10-bench.json
  - test-evidence/ACC-NLP-LATENCY-2026-05-10-integration.log
```

### 摘要

- 顺序压测 1000 条 + 50 并发压测 10 分钟
- P50=1850ms, P95=3820ms, P99=5200ms (P99 触告警但未阻塞)
- 错误率 0.05% (5 条超时,均为 ASR 阶段)

### 备注

- P99 触发告警但 ACC 通过 (predicate 仅看 P95)。
- ARCH-020 降级路径未触发 (NLP 服务全程健康)。

---

## ACC-NLP-ACCURACY: NLP 意图准确率

```yaml
acceptance-id: ACC-NLP-ACCURACY
related-tcs:
  - TC-NLP-002
target: parse_accuracy >= 0.90
measured: 0.924
unit: ratio
status: pass
run-date: YYYY-MM-DD
run-by: 算法.赵六
build: abc1234
data-set: nlp-1000-labeled (snapshot 2026-05-10)
evidence-files:
  - test-evidence/ACC-NLP-ACCURACY-2026-05-10.json
  - test-evidence/ACC-NLP-ACCURACY-2026-05-10-errors.jsonl
```

### 摘要

| 意图 | 准确率 | 通过门槛 |
| :--- | :--- | :--- |
| APPLY_FIXED | 0.945 | 0.80 |
| APPLY_SHARED | 0.912 | 0.80 |
| QUERY_AVAILABLE | 0.938 | 0.80 |
| RELEASE | 0.891 | 0.80 |
| OTHERS | 0.823 | 0.80 |
| **整体** | **0.924** | **0.90** |

- 错例 76 条,主要集中在 RELEASE 类 (歧义"释放"/"取消")。
- 错例样本已归算法侧,纳入下一轮微调数据。

---

## ACC-NLP-FALLBACK: NLP 不可用时手动路径必达

```yaml
acceptance-id: ACC-NLP-FALLBACK
related-tcs:
  - TC-NLP-003
target: manual_fallback_availability == 1.0
measured: 1.0
unit: ratio
status: pass
run-date: YYYY-MM-DD
run-by: 测试.王五
build: abc1234
data-set: scenario-nlp-down-v1
evidence-files:
  - test-evidence/ACC-NLP-FALLBACK-2026-05-10.log
```

### 摘要

| 场景 | 触发方式 | 结果 |
| :--- | :--- | :--- |
| 超时 | NLP 返回 504 | ✅ 跳转手动,fallback_log timeout |
| 5xx | NLP 返回 503 | ✅ 跳转手动,fallback_log 5xx |
| 网络不可达 | iptables drop | ✅ 跳转手动,fallback_log unreachable |

---

## ACC-OBS-TRACE-COVERAGE: 全链路 traceId 覆盖 (FAIL)

```yaml
acceptance-id: ACC-OBS-TRACE-COVERAGE
related-tcs:
  - TC-OBS-001
target: trace_coverage_ratio >= 1.0
measured: 0.998
unit: ratio
status: fail
run-date: YYYY-MM-DD
run-by: 测试.王五
build: abc1234
data-set: prod-traffic-sample-1d (snapshot 2026-05-09)
evidence-files:
  - test-evidence/ACC-OBS-TRACE-COVERAGE-2026-05-10.json
blocker:
  reason: |
    Kafka 异步消费链路有 0.2% 条目缺失 traceId。
    定位: 老业务 SDK 不透传 X-Trace-Id header。
    需求方: 架构 + 开发 联合 fix。
  owner: 架构.李四
  action: 提交补丁 commit `def5678`,重新跑测后更新本条 evidence。
  blocking-archive: true
```

### 摘要

- 1 天生产流量样本: 1,232,841 条调用,3,287 条缺 traceId。
- 缺失集中在 Kafka 消费 → DB 写入链路,源头为老业务 SDK。
- 已识别 fix 路径,但本轮 change 未归档。

### 备注

- 阻塞本 change 归档,等待 patch + 复测。

---

## ACC-<NEXT>: <下一条证据>

<!-- 复制上方区块结构。 -->
