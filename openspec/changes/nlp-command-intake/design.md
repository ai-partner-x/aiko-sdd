---
id: nlp-command-intake
schema: spec-driven-m
artifact: design
version: 1
status: draft
owner: 开发.赵六
reviewers:
  - 架构.王五
  - 算法.周八
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-arch/architecture.md
    - openspec/changes/nlp-command-intake-arch/adr.md
    - openspec/changes/nlp-command-intake-arch/quality-attributes.md
    - openspec/changes/nlp-command-intake-pm/ai-spec.md
    - openspec/changes/nlp-command-intake/specs/nlp-command-intake/spec.md
  downstream:
    - openspec/changes/nlp-command-intake/tasks.md
---

# 内部实现设计:NLP 指令入口

本文是 capability **内部实现**。系统级架构归 [architecture.md](../nlp-command-intake-arch/architecture.md);决策权衡归 [adr.md](../nlp-command-intake-arch/adr.md)。

## 1. 模块结构

```text
nlp-command-intake-svc/
├── controller/
│   ├── NlpController.java       # POST /api/ai/nlp/parse
│   └── SpeechController.java    # POST /api/ai/speech/transcribe
├── orchestrator/
│   ├── IntakeOrchestrator.java  # 主流程编排
│   ├── MultiTurnStateMachine.java
│   └── FallbackDispatcher.java
├── ai/
│   ├── LlmClient.java           # 调 vLLM(Dify Workflow)
│   ├── AsrClient.java           # 调 FunASR
│   └── PromptTemplates.java     # Few-shot 模板
├── dictionary/
│   ├── DictCache.java           # 本地 LRU + 5 min TTL
│   └── DictRpc.java             # seat-dictionary-service 客户端
├── guard/
│   ├── GuardChecker.java        # 实现 GUARD-001
│   ├── ConfidenceTier.java
│   └── SafetyClassifier.java
├── observability/
│   ├── TraceEmitter.java
│   ├── MetricEmitter.java
│   └── AuditLogger.java         # PII mask + 90 天 retention
└── infra/
    ├── RedisSessionStore.java   # ADR-002
    ├── NetworkPolicy.yaml       # K8s 出向限制
    └── CircuitBreaker.java
```

## 2. 关键数据结构

### 2.1 NlpParseRequest / Response

```java
class NlpParseRequest {
  String utterance;          // 1..200
  String sessionId;          // 多轮才传
  Map<String, Object> context;
}

class NlpParseResponse {
  String intent;             // seat_apply / seat_query / seat_cancel / unknown
  Map<String, Object> entities;  // building / floor / capacity / time / purpose
  double confidence;         // 0..1
  String traceId;
  boolean fallback;
  String fallbackReason;     // ai_service_timeout / ai_service_5xx / low_confidence / ...
  String userInputPreserved; // fallback 时保留
  boolean truncated;
}
```

### 2.2 多轮会话状态

Redis 存储,key = `nlp:session:{sessionId}`,TTL 90 s:

```json
{
  "sessionId": "uuid",
  "userId": "emp001",
  "turn": 2,
  "history": [
    {"role": "user", "text": "申请明天会议工位"},
    {"role": "system", "text": "请问在哪个楼栋?"},
    {"role": "user", "text": "北京大厦"}
  ],
  "extracted": {"building": "北京大厦", "purpose": "会议", "time": "明天"},
  "missing": ["floor", "capacity"],
  "createdAt": 1747500000000,
  "traceId": "abc-123"
}
```

### 2.3 Prompt 模板(Few-shot)

具体 prompt 模板存配置(可热更新),骨架:

```text
你是工位申请助手。从用户中文输入抽取意图与实体,返回 JSON。

意图: seat_apply / seat_query / seat_cancel
实体:
  - building: 楼栋名(如"北京大厦")
  - floor: 楼层(如"3 层")
  - capacity: 容纳人数(整数)
  - time: 时间(如"明天上午")
  - purpose: 用途(如"会议")

示例 1: ...
示例 2: ...
示例 3: ...

用户输入: {{utterance}}
请输出 JSON,不要解释。
```

## 3. 关键流程

### 3.1 单轮文本解析

```text
1. NlpController 接收请求
2. 校验长度 1..200(不合法 → 400)
3. IntakeOrchestrator.parseSingleTurn(req)
   ├─ 注入 trace_id(网关已注入)
   ├─ LlmClient.parse(prompt)         (timeout 8s, no retry)
   │   └─ 内部调 Dify Workflow
   ├─ DictCache → DictRpc.lookup(实体)  (timeout 2s, retry 1)
   ├─ GuardChecker.check(confidence + safety)
   ├─ MetricEmitter(异步)
   └─ 返回 NlpParseResponse
4. AuditLogger.write(脱敏后)
```

错误路径:LlmClient 抛超时/熔断 → FallbackDispatcher.fallback() → 返回 fallback=true。

### 3.2 多轮补全

```text
1. SpeechController / NlpController 接到带 sessionId 的请求
2. MultiTurnStateMachine.transition(session, newUtterance)
   ├─ Redis 拉取 session
   ├─ 检查 turn ≤ 3,age ≤ 90s
   ├─ 合并 history → 重新调 LlmClient.parse(含 history)
   ├─ DictRpc 校验
   ├─ 若仍缺必填实体 → 生成下一轮提问
   ├─ 若 turn == 3 仍缺 → FallbackDispatcher
   └─ 返回 next_question / parsed_result / fallback
3. Redis 写回新 state
```

### 3.3 语音转写 → 解析

```text
1. SpeechController 接 audio bytes
2. AsrClient.transcribe(audio)         (timeout 8s, retry 1)
3. 转写 confidence < 0.7 → 返回 transcript_quality=low,提示重说
4. 转写文本进入 NlpParseFlow(单轮 / 多轮)
```

## 4. 关键算法/伪代码

### 4.1 ConfidenceTier 判定

```java
enum Tier { HIGH, MEDIUM, LOW }
Tier classify(double conf) {
  if (conf >= 0.85) return HIGH;
  if (conf >= 0.6)  return MEDIUM;
  return LOW;
}

Action decide(Tier tier, boolean dictHit, int turn) {
  if (tier == HIGH && dictHit) return AI_DIRECT;
  if (tier == LOW)             return FALLBACK;
  if (turn >= 3)               return FALLBACK;
  return ASK_NEXT_TURN;
}
```

### 4.2 PII 脱敏

```java
String mask(String input) {
  return input
    .replaceAll("\\b(\\d{3})\\d{4}(\\d{4})\\b", "$1****$2")        // 手机号
    .replaceAll("\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z|a-z]{2,7}\\b", "***@***")
    .replaceAll("\\bemp\\d{6,}\\b", "emp***");                     // 工号
}
```

### 4.3 熔断

用 Resilience4j CircuitBreaker:

```java
CircuitBreakerConfig.custom()
  .failureRateThreshold(50f)
  .slidingWindowSize(10)
  .minimumNumberOfCalls(5)
  .waitDurationInOpenState(Duration.ofSeconds(30))
  .build();
```

## 5. 接口契约

### POST /api/ai/nlp/parse

```http
POST /api/ai/nlp/parse HTTP/1.1
Content-Type: application/json
X-Trace-Id: abc-123
Authorization: Bearer <SSO token>

{
  "utterance": "帮我申请明天上午北京大厦 3 人会议工位",
  "sessionId": "uuid",      // 可选,多轮才传
  "context": {}
}
```

response 200:

```json
{
  "intent": "seat_apply",
  "entities": {
    "building": "北京大厦",
    "capacity": 3,
    "time": "明天上午",
    "purpose": "会议"
  },
  "confidence": 0.91,
  "traceId": "abc-123",
  "fallback": false
}
```

response fallback(200):

```json
{
  "fallback": true,
  "fallbackReason": "ai_service_timeout",
  "userInputPreserved": "帮我申请明天上午...",
  "traceId": "abc-123"
}
```

### POST /api/ai/speech/transcribe

```http
POST /api/ai/speech/transcribe HTTP/1.1
Content-Type: audio/wav
X-Trace-Id: abc-123
```

response 200:

```json
{
  "transcript": "帮我申请明天上午北京大厦 3 人会议工位",
  "confidence": 0.85,
  "transcriptQuality": "high",
  "traceId": "abc-123"
}
```

## 6. 错误码

| code | 状态码 | 含义 |
| :--- | :---: | :--- |
| `EMPTY_INPUT` | 400 | 输入为空 |
| `INPUT_TOO_LONG` | 400 | 已截断到 200 字符 |
| `AUDIO_TOO_LONG` | 413 | 音频 > 30s |
| `SESSION_EXPIRED` | 410 | 多轮会话超时 |
| `SESSION_EXHAUSTED` | 200(fallback) | 3 轮未完成 |
| `INTERNAL_ERROR` | 500 | 内部错误,触发 fallback |

## 7. 配置项

```yaml
nlp:
  llm:
    endpoint: http://dify-internal.aiko/api/v1/workflow/run
    timeout-ms: 8000
    workflow-id: nlp-intake-v1
    breaker:
      failure-rate-threshold: 50
      sliding-window-size: 10
      open-duration-seconds: 30
  asr:
    endpoint: http://funasr-internal.aiko/api/v1/asr
    timeout-ms: 8000
  dict:
    endpoint: http://seat-dictionary-internal.aiko
    timeout-ms: 2000
    cache:
      max-size: 2000
      ttl-minutes: 5
  session:
    redis-prefix: "nlp:session:"
    ttl-seconds: 90
    max-turns: 3
  guard:
    confidence-high: 0.85
    confidence-medium: 0.6
  audit:
    retention-days: 90
    pii-mask-enabled: true
  network:
    egress-allowlist:
      - dify-internal.aiko
      - funasr-internal.aiko
      - seat-dictionary-internal.aiko
      - redis-internal.aiko
```

## 8. 性能考量

详见 [quality-attributes.md QA-PERF-001](../nlp-command-intake-arch/quality-attributes.md):

- LLM 子调用预算 3500 ms,字典 800 ms,总预算 4750 ms + 250 ms 缓冲
- 字典 LRU 命中 P50 < 10 ms
- metric 异步 100 ms 内,不阻塞响应

## 9. 安全考量

详见 [quality-attributes.md QA-SEC-001](../nlp-command-intake-arch/quality-attributes.md):

- 网络出向白名单(配置层 enforcement + NetworkPolicy 网络层 enforcement)
- 配置含公网域名时 CI 拦截构建
- 日志 PII mask 默认开启(配置 pii-mask-enabled: true)
- 审计日志 90 天,带 trace_id / model-version / decision-path

## 10. 可观测设计

- OpenTelemetry SDK 嵌入所有组件
- 关键 span:`nlp.parse` / `llm.call` / `dict.lookup` / `guard.check`
- 关键 metric:METRIC-001/002/003(详见 PM 包 rollout.md)
- 仪表盘按 trace_id 反查完整决策路径

## 禁止

- 不重复定义 NFR 数字(目标值在 nfr.md)
- 不重写架构正文(只引 ARCH-* / ADR-*)
- 不写业务规则(归 requirements.md / specs)
