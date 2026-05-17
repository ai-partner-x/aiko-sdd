---
package: <change-name 或 PRD-ID>
version: 1.0
status: draft
owner: 测试.<姓名>
reviewer: 产品.<姓名>, 架构.<姓名>, 开发.<姓名>
last-reviewed: YYYY-MM-DD
sources:
  - openspec/changes/<name>/acceptance.md
  - openspec/changes/<name>/specs/**/spec.md
notes: |
  测试用例设计层。每条 TC-* 必须 trace 到 ACC-* 或 spec scenario。
---

# 测试用例

<!--
原则:
- 用例必须 trace 到上游 (ACC-*/spec scenario),不允许游离。
- 不重写需求或验收,通过 ID 引用。
- 覆盖必须含 happy + fallback/error。
- AI 类必须含降级用例。
-->

## 索引

| ID | 类型 | 关联验收 | 关联 spec | 优先级 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-NLP-001 | integration | ACC-NLP-LATENCY | nlp-command-intake §Requirement 1 | P0 | designed |
| TC-NLP-002 | accuracy | ACC-NLP-ACCURACY | nlp-command-intake §Requirement 1 | P0 | designed |
| TC-NLP-003 | fallback | ACC-NLP-FALLBACK | nlp-command-intake §Requirement 1 (fallback) | P0 | designed |
| TC-NLP-004 | performance | ACC-NLP-LATENCY | — | P0 | designed |
|  |  |  |  |  |  |

---

## TC-NLP-001: NLP 解析延迟集成测试

```yaml
id: TC-NLP-001
type: integration            # unit | integration | e2e | performance | accuracy | security | fallback
priority: P0
status: designed             # designed | scripted | passed | failed | blocked | deprecated
owner: 测试.王五
reviewer: 开发.周八
last-reviewed: YYYY-MM-DD
trace:
  acceptance:
    - ACC-NLP-LATENCY
  spec-scenario:
    - openspec/changes/<name>/specs/nlp-command-intake/spec.md §Requirement 1 / Scenario "成功解析"
script: tests/integration/test_nlp_latency.py::test_single_request_p95
data-set: nlp-1000-labeled
environment: dev + 预生产
```

### 测试目标

验证单次 NLP 解析请求在 5s 内返回完整结果。

### 前置条件

- NLP 服务健康检查通过
- ASR 服务可用
- 测试数据集 `nlp-1000-labeled` 已加载到 fixtures

### 步骤

1. 启动测试 fixture: `pytest --fixture=nlp_intake_stack`
2. 顺序发送 1000 条文本输入到 `/intake/parse`,带 traceId
3. 记录每条响应延迟 (端到端)
4. 计算 P95 延迟

### 预期结果

- HTTP 200 响应率 >= 99.9% (失败率 <= 0.1%,见 ACC-NLP-LATENCY)
- P95 延迟 <= 5000ms
- 每条响应含 `intent`/`entities`/`confidence`/`traceId`

### 失败处理

- 失败结果落到 `test-evidence.md` 对应 evidence 条目
- 阻塞归档,回到架构 / 开发阶段定位

---

## TC-NLP-002: NLP 意图准确率离线评测

```yaml
id: TC-NLP-002
type: accuracy
priority: P0
status: designed
owner: 算法.赵六
trace:
  acceptance:
    - ACC-NLP-ACCURACY
  spec-scenario:
    - openspec/changes/<name>/specs/nlp-command-intake/spec.md §Requirement 1
script: eval/nlp_intent_eval.py
data-set: nlp-1000-labeled
environment: 离线
```

### 测试目标

整体意图识别准确率 ≥ 0.90,每类意图准确率 ≥ 0.80。

### 步骤

1. 加载 `nlp-1000-labeled` 数据集
2. 对每条输入运行 NLP parse
3. 与 ground truth 对比,计算混淆矩阵
4. 输出整体 + 各意图准确率

### 预期结果

- 整体准确率 ≥ 0.90
- 每类意图 (APPLY_FIXED / APPLY_SHARED / QUERY_AVAILABLE / RELEASE / OTHERS) 准确率 ≥ 0.80
- 错例样本输出到 `test-evidence/ACC-NLP-ACCURACY-<date>-errors.jsonl`

---

## TC-NLP-003: NLP 服务不可用时降级到手动表单

```yaml
id: TC-NLP-003
type: fallback
priority: P0
status: designed
owner: 测试.王五
trace:
  acceptance:
    - ACC-NLP-FALLBACK
  spec-scenario:
    - openspec/changes/<name>/specs/nlp-command-intake/spec.md §Requirement 1 / Scenario "NLP 服务降级"
script: tests/integration/test_nlp_fallback.py
data-set: scenario-nlp-down-v1
environment: dev + 预生产
```

### 测试目标

NLP 服务超时 / 5xx / 网络不可达 三种异常下,手动表单均可达且 `ai_fallback_log` 有记录。

### 步骤

| 子用例 | 故障注入 | 期望 |
| :--- | :--- | :--- |
| TC-NLP-003.a | NLP 服务返回 504 (5s 超时) | 前端跳转手动表单,fallback_log 有 timeout 记录 |
| TC-NLP-003.b | NLP 服务返回 503 | 前端跳转手动表单,fallback_log 有 5xx 记录 |
| TC-NLP-003.c | NLP 服务网络不可达 (iptables drop) | 前端跳转手动表单,fallback_log 有 unreachable 记录 |

### 预期结果

- 三种异常下 `manual_fallback_availability == 1.0` (HTTP 状态码非 5xx)
- `ai_fallback_log` 表三类事件分别 ≥ 1 条
- 业务主路径不阻塞 (用户能完成申请)

---

## TC-NLP-004: NLP 解析 50 并发压测

```yaml
id: TC-NLP-004
type: performance
priority: P0
status: designed
owner: 测试.王五
trace:
  acceptance:
    - ACC-NLP-LATENCY
script: bench/nlp_latency.py
data-set: nlp-1000-labeled
environment: 预生产
```

### 测试目标

50 并发持续压测 10 分钟,P95 延迟 ≤ 5000ms,错误率 ≤ 0.1%。

### 步骤

1. 起 50 个并发 worker
2. 每个 worker 从 `nlp-1000-labeled` 抽取请求循环发送
3. 持续 10 分钟
4. 收集所有响应延迟和错误码

### 预期结果

- P95 延迟 ≤ 5000ms
- P99 延迟 ≤ 8000ms (告警阈值,非阻塞)
- 错误率 ≤ 0.1%
- 输出 `test-evidence/ACC-NLP-LATENCY-<date>-bench.json` (含原始延迟序列)

---

## TC-<NEXT>: <下一条用例>

<!-- 复制上方区块结构,补全字段。 -->
