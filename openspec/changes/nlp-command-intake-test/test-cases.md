---
id: nlp-command-intake-test
schema: test-driven
artifact: test-cases
version: 1
status: draft
owner: 测试.孙七
reviewers:
  - 产品.李四
  - 开发.赵六
  - 算法.周八
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/acceptance.md
    - openspec/changes/nlp-command-intake/specs/nlp-command-intake/spec.md
  downstream:
    - openspec/changes/nlp-command-intake-test/test-evidence.md
---

# 测试用例:NLP 指令入口

每条 TC **引用**对应 ACC-* / Spec Scenario 作为通过判定。**不重写**判定标准。

## 索引

| TC ID | 类别 | 关联 ACC / Scenario | 状态 |
| :--- | :--- | :--- | :--- |
| TC-NLP-PERF-001 | 性能 | ACC-NLP-LATENCY | draft |
| TC-NLP-ACC-001 | 准确率 | ACC-NLP-ACCURACY | draft |
| TC-NLP-FALLBACK-001..005 | 降级 | ACC-NLP-FALLBACK | draft |
| TC-NLP-MT-001..004 | 多轮 | ACC-NLP-MULTI-TURN | draft |
| TC-NLP-DICT-001..004 | 字典回查 | ACC-NLP-ACCURACY | draft |
| TC-SEC-NETWORK-001 | 安全 | ACC-SEC-NETWORK | draft |
| TC-OBS-TRACE-001 | 可观测 | ACC-OBS-TRACE | draft |
| TC-NLP-INPUT-001..003 | 输入校验 | spec Scenario | draft |
| TC-NLP-SPEECH-001..003 | 语音转写 | spec Scenario | draft |
| TC-NLP-PII-001..002 | PII 脱敏 | spec Scenario | draft |

---

## 1. 性能

### TC-NLP-PERF-001:端到端解析延迟 P95

```yaml
id: TC-NLP-PERF-001
type: performance
related-acc: ACC-NLP-LATENCY
preconditions:
  - 部署在 production-like 环境(GPU 资源 30% 头部预留)
  - 内网 LLM / 字典服务可用
test-data:
  dataset: nlp-1000-labeled
  sample-size: 1000
steps:
  - step: 1
    action: 用 wrk2 / locust 100 并发持续 5 min 调 /api/ai/nlp/parse
  - step: 2
    action: 收集所有请求的端到端延迟 + trace
  - step: 3
    action: 计算 P50 / P95 / P99
expected:
  - P95 ≤ 5000 ms
  - P99 ≤ 8000 ms
  - 错误率 < 0.1%
  - trace_id 100% 覆盖
execution: automated
runner: nlp-perf-bench
```

---

## 2. 准确率

### TC-NLP-ACC-001:意图识别整体与类别准确率

```yaml
id: TC-NLP-ACC-001
type: accuracy
related-acc: ACC-NLP-ACCURACY
preconditions:
  - 评估数据集 nlp-eval-v1 已就绪(每意图类别 ≥ 300 条)
  - 训练集与评估集严格隔离(DATA-001)
test-data:
  dataset: nlp-eval-v1
  size: 1000
steps:
  - step: 1
    action: 离线批量推理(完整 1000 条)
  - step: 2
    action: 与标注 ground truth 对比,计算 intent_accuracy
  - step: 3
    action: 按 seat_apply / seat_query / seat_cancel 分类计算
  - step: 4
    action: 计算 entity_f1
expected:
  - intent_accuracy 整体 ≥ 0.90
  - seat_apply ≥ 0.92,seat_query ≥ 0.88,seat_cancel ≥ 0.85
  - entity_f1 ≥ 0.85
execution: automated
runner: ai-eval-pipeline
```

---

## 3. 降级(任何 AI 项目必填)

### TC-NLP-FALLBACK-001:LLM 服务超时降级

```yaml
id: TC-NLP-FALLBACK-001
type: fallback
related-acc: ACC-NLP-FALLBACK
preconditions:
  - 用 Toxiproxy 在 LLM endpoint 前注入 9s 延迟
steps:
  - step: 1
    action: POST /api/ai/nlp/parse,utterance="申请明天会议工位"
  - step: 2
    action: 等待响应
expected:
  - 响应 200 + fallback=true
  - fallbackReason="ai_service_timeout"
  - userInputPreserved=原始输入
  - 端到端 ≤ 9000 ms(8s timeout + 1s 处理)
  - trace_id + audit log 含 fallback 原因
execution: automated
runner: chaos-test
```

### TC-NLP-FALLBACK-002:LLM 5xx 降级

```yaml
id: TC-NLP-FALLBACK-002
type: fallback
related-acc: ACC-NLP-FALLBACK
preconditions:
  - mock LLM 返回 503
steps:
  - step: 1
    action: POST /api/ai/nlp/parse
expected:
  - fallback=true,fallbackReason="ai_service_5xx"
execution: automated
```

### TC-NLP-FALLBACK-003:熔断触发降级

```yaml
id: TC-NLP-FALLBACK-003
type: fallback
related-acc: ACC-NLP-FALLBACK
preconditions:
  - 连续触发 5 次 LLM 失败,熔断打开
steps:
  - step: 1
    action: 第 6 次请求
expected:
  - fallback=true,无新的 LLM 调用(从 trace 验证)
  - 30s 后熔断半开,新请求恢复尝试
execution: automated
```

### TC-NLP-FALLBACK-004:置信度低降级

```yaml
id: TC-NLP-FALLBACK-004
type: fallback
related-acc: ACC-NLP-FALLBACK
preconditions:
  - mock LLM 返回 confidence=0.4
steps:
  - step: 1
    action: POST /api/ai/nlp/parse,utterance="今天天气怎么样"
expected:
  - fallback=true,fallbackReason="low_confidence"
execution: automated
```

### TC-NLP-FALLBACK-005:多轮 3 轮未完成降级

```yaml
id: TC-NLP-FALLBACK-005
type: fallback
related-acc: ACC-NLP-FALLBACK
preconditions:
  - 用户连续 3 轮回答都无法补全 building 实体
steps:
  - step: 1
    action: 第 1 轮"申请会议工位"
  - step: 2
    action: 第 2 轮"明天"
  - step: 3
    action: 第 3 轮"3 人"
expected:
  - 第 3 轮响应:fallback=true,fallbackReason="multi_turn_exhausted"
  - 保留 1-3 轮所有输入
execution: automated
```

---

## 4. 多轮补全

### TC-NLP-MT-001:2 轮成功补全

```yaml
id: TC-NLP-MT-001
type: functional
related-acc: ACC-NLP-MULTI-TURN
steps:
  - step: 1
    action: 第 1 轮"申请明天会议工位"
  - step: 2
    action: 系统应追问"请问在哪个楼栋?"
  - step: 3
    action: 第 2 轮"北京大厦"
expected:
  - 第 2 轮 turn=2,intent="seat_apply",entities 含 building="北京大厦"
  - 响应 fallback=false
execution: automated
```

### TC-NLP-MT-002:用户主动取消释放会话

```yaml
id: TC-NLP-MT-002
type: functional
related-acc: ACC-NLP-MULTI-TURN
steps:
  - step: 1
    action: 启动多轮会话
  - step: 2
    action: 第 2 轮调 /api/ai/nlp/cancel + sessionId
expected:
  - Redis 中 nlp:session:{sessionId} 立即删除
  - 后续请求该 sessionId 返回 410 SESSION_EXPIRED
execution: automated
```

### TC-NLP-MT-003:会话 90s 自动过期

```yaml
id: TC-NLP-MT-003
type: functional
related-acc: ACC-NLP-MULTI-TURN
steps:
  - step: 1
    action: 启动会话
  - step: 2
    action: 等 95s 不发新请求
  - step: 3
    action: 用同 sessionId 请求
expected:
  - 响应 fallback=true,fallbackReason="session_timeout"
  - Redis key 已过期
execution: automated
```

### TC-NLP-MT-004:多轮统计成功率 ≥ 0.80

```yaml
id: TC-NLP-MT-004
type: functional
related-acc: ACC-NLP-MULTI-TURN
test-data:
  dataset: multi-turn-scenario-suite
  size: 200
steps:
  - step: 1
    action: 跑全部 200 个多轮场景
  - step: 2
    action: 统计 multi_turn_success_rate
expected:
  - multi_turn_success_rate ≥ 0.80
execution: automated
```

---

## 5. 字典回查

### TC-NLP-DICT-001:实体命中字典直接通过

```yaml
id: TC-NLP-DICT-001
type: functional
related-acc: ACC-NLP-ACCURACY
steps:
  - step: 1
    action: utterance 含"北京大厦"(字典命中)
expected:
  - response.entities.building = "北京大厦"
  - 无多轮提问
execution: automated
```

### TC-NLP-DICT-002:别名映射

```yaml
id: TC-NLP-DICT-002
type: functional
related-acc: ACC-NLP-ACCURACY
steps:
  - step: 1
    action: utterance 含"北京大楼"(别名 → 北京大厦)
expected:
  - response.entities.building = "北京大厦"
execution: automated
```

### TC-NLP-DICT-003:实体未命中字典触发多轮

```yaml
id: TC-NLP-DICT-003
type: functional
related-acc: ACC-NLP-MULTI-TURN
steps:
  - step: 1
    action: utterance 含"某楼"
expected:
  - response 中含 next_question="请问在哪个楼栋?"
execution: automated
```

### TC-NLP-DICT-004:字典服务超时降级到下拉选择

```yaml
id: TC-NLP-DICT-004
type: functional
related-acc: ACC-NLP-MULTI-TURN
preconditions:
  - 字典 RPC 注入 3s 延迟(超过 2s timeout)
steps:
  - step: 1
    action: POST /api/ai/nlp/parse
expected:
  - response 中含建议下拉列表(building_candidates)
  - 字典回查超时被 trace 记录
execution: automated
```

---

## 6. 安全

### TC-SEC-NETWORK-001:7 天网络审计

```yaml
id: TC-SEC-NETWORK-001
type: security
related-acc: ACC-SEC-NETWORK
preconditions:
  - 服务已部署到 staging 7 天
test-data:
  window: 7d
steps:
  - step: 1
    action: 拉 staging 出向流量审计日志
  - step: 2
    action: 统计 external_llm_call_count
  - step: 3
    action: 统计 pii_in_log_count
expected:
  - external_llm_call_count == 0
  - pii_in_log_count == 0
execution: automated
runner: network-audit
```

---

## 7. 可观测

### TC-OBS-TRACE-001:trace 与 metric 覆盖率

```yaml
id: TC-OBS-TRACE-001
type: observability
related-acc: ACC-OBS-TRACE
preconditions:
  - 服务已部署 1 天
test-data:
  window: 1d
steps:
  - step: 1
    action: 抽样 10000 条请求
  - step: 2
    action: 检查每条请求 trace_id 存在
  - step: 3
    action: 检查 metric 发射数 = 调用数
expected:
  - trace_id_coverage == 1.0
  - metric_emission_rate == 1.0
execution: automated
```

---

## 8. 输入校验

### TC-NLP-INPUT-001:空输入拒绝

```yaml
id: TC-NLP-INPUT-001
type: functional
related-spec: 系统应解析中文文本指令为结构化结果 / 空输入拒绝
steps:
  - step: 1
    action: utterance=""
expected:
  - 状态码 400,error_code="EMPTY_INPUT"
execution: automated
```

### TC-NLP-INPUT-002:超长输入截断

```yaml
id: TC-NLP-INPUT-002
type: functional
related-spec: 系统应解析中文文本指令为结构化结果 / 输入长度超限自动截断
steps:
  - step: 1
    action: utterance = 250 字符
expected:
  - 200 + truncated=true
  - 实际处理仅前 200 字符
execution: automated
```

### TC-NLP-INPUT-003:正常解析

```yaml
id: TC-NLP-INPUT-003
type: functional
related-spec: 文本指令成功解析
steps:
  - step: 1
    action: utterance="帮我申请明天上午北京大厦 3 人会议工位"
expected:
  - intent="seat_apply"
  - entities 含 building / capacity / time / purpose
  - confidence ≥ 0.85
execution: automated
```

---

## 9. 语音转写

### TC-NLP-SPEECH-001:中文短语音正常转写

```yaml
id: TC-NLP-SPEECH-001
type: functional
related-spec: 系统应支持中文短语音转写为文本 / 语音成功转写
steps:
  - step: 1
    action: 上传 10s wav,内容"申请明天会议工位"
expected:
  - transcript 非空
  - confidence ≥ 0.7
  - 端到端 ≤ 3000 ms
execution: manual + automated(语料 30 条)
```

### TC-NLP-SPEECH-002:背景噪音低质提示

```yaml
id: TC-NLP-SPEECH-002
type: functional
related-spec: 转写置信度低提示重说
steps:
  - step: 1
    action: 上传含 80 dB 背景噪音的语音
expected:
  - transcriptQuality="low"
  - 提示"未能识别,请再说一次"
execution: automated
```

### TC-NLP-SPEECH-003:超长语音拒绝

```yaml
id: TC-NLP-SPEECH-003
type: functional
related-spec: 语音超长拒绝
steps:
  - step: 1
    action: 上传 35s wav
expected:
  - 状态码 413,error_code="AUDIO_TOO_LONG"
execution: automated
```

---

## 10. PII 脱敏

### TC-NLP-PII-001:输入含手机号入库前脱敏

```yaml
id: TC-NLP-PII-001
type: security
related-spec: 输入含手机号入库前脱敏
steps:
  - step: 1
    action: utterance 含 "13812345678"
  - step: 2
    action: 检查 audit log
expected:
  - 日志中"13812345678"被替换为"138****5678"
  - 原始 utterance 不出现在 audit log
execution: automated
```

### TC-NLP-PII-002:语音文件 24h 自动清理

```yaml
id: TC-NLP-PII-002
type: security
related-spec: 语音文件 24 小时后自动清理
steps:
  - step: 1
    action: 上传一段语音
  - step: 2
    action: 等待 25h 后查 S3 / 对象存储
expected:
  - 该音频文件已删除
execution: scheduled
```

---

## 测试运行计划

| 阶段 | 范围 | 触发 | 频率 |
| :--- | :--- | :--- | :--- |
| 单测 | 各 component | PR | 每次 PR |
| 集成 | E2E happy + fallback 主路径 | PR | 每次 PR |
| 性能 | TC-NLP-PERF-001 | nightly | 每晚 |
| 准确率 | TC-NLP-ACC-001 | 模型更新 | 每次模型版本变更 |
| chaos | TC-NLP-FALLBACK-001..005 | 周 | 每周 |
| 安全审计 | TC-SEC-NETWORK-001 | 周 | 每周 |
| 可观测 | TC-OBS-TRACE-001 | nightly | 每晚 |

## 禁止

- 不重写 ACC-* 通过条件(只引)
- 不写实测结果(归 test-evidence.md)
- 不重定义需求(归 requirements.md / specs)
