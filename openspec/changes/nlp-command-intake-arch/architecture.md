---
id: nlp-command-intake-arch
schema: arch-driven
artifact: architecture
version: 1
status: draft
owner: 架构.王五
reviewers:
  - 产品.李四
  - 开发.赵六
  - 测试.孙七
  - 安全.吴九
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
    - openspec/changes/nlp-command-intake-pm/nfr.md
    - openspec/changes/nlp-command-intake-pm/ai-spec.md
    - AGENTS.md
  downstream:
    - openspec/changes/nlp-command-intake-arch/adr.md
    - openspec/changes/nlp-command-intake/design.md
---

# 系统架构:NLP 指令入口

本文是 NLP 指令入口能力的**系统级架构**。capability 内部实现归 `nlp-command-intake/design.md`,具体决策与权衡归 `adr.md`。

## 索引

| ID | 类型 | 标题 | 关联 PM 上游 |
| :--- | :--- | :--- | :--- |
| ARCH-001 | boundary | 系统边界与外部接口 | REQ-FN-NLP-001, REQ-SEC-NLP-001 |
| ARCH-002 | layering | 分层与组件 | REQ-FN-NLP-001..004 |
| ARCH-003 | dataflow | 端到端数据流 | REQ-FN-NLP-001, REQ-NFR-PERF-001 |
| ARCH-004 | resilience | 降级与超时策略 | ACC-NLP-FALLBACK, GUARD-001 |
| ARCH-005 | security | 网络与数据边界 | REQ-SEC-NLP-001, ACC-SEC-NETWORK |
| ARCH-006 | observability | trace / metric / log | ACC-OBS-TRACE |

---

## ARCH-001:系统边界与外部接口

```yaml
id: ARCH-001
status: draft
type: boundary
related-pm:
  - REQ-FN-NLP-001
  - REQ-SEC-NLP-001
inbound-interfaces:
  - name: NLP 解析 HTTP 接口
    path: POST /api/ai/nlp/parse
    auth: 企业 SSO + X-Trace-Id 必填
    consumers:
      - 企业微信 H5(工位申请页)
      - 后台行政管理控制台
  - name: 语音转写 HTTP 接口
    path: POST /api/ai/speech/transcribe
    auth: 同上
    consumers:
      - 企业微信 H5(语音按钮)
outbound-interfaces:
  - name: 工位字典查询
    target: 内网 seat-dictionary-service
    protocol: HTTP/REST
    timeout: 2s
  - name: 表单 fallback
    target: 既有 seat-apply-form
    protocol: 前端跳转(URL + 参数)
network-boundary:
  network: enterprise-internal-only
  no-public-egress: true
  hard-constraint: AGENTS.md §Hard Constraints "AI 模型与数据不出企业内网"
```

### 系统上下文图(C4 Level 1)

```mermaid
graph LR
  user[员工/管理员]
  wechat[企业微信 H5]
  console[行政控制台]
  nlp[NLP 指令入口服务]
  llm[内网 LLM<br/>vLLM + Dify]
  asr[内网语音转写<br/>FunASR]
  dict[工位字典服务]
  form[既有表单 fallback]

  user --> wechat
  user --> console
  wechat --> nlp
  console --> nlp
  nlp --> llm
  nlp --> asr
  nlp --> dict
  nlp -. fallback .-> form
```

---

## ARCH-002:分层与组件

```yaml
id: ARCH-002
status: draft
type: layering
related-pm:
  - REQ-FN-NLP-001
  - REQ-FN-NLP-002
  - REQ-FN-NLP-003
  - REQ-FN-NLP-004
layers:
  - name: API 层
    responsibility: 鉴权 / 限流 / trace_id 注入 / 输入校验
    components:
      - api-gateway(企业微信 SSO 网关)
      - nlp-controller(/api/ai/nlp/parse)
      - speech-controller(/api/ai/speech/transcribe)
  - name: 编排层
    responsibility: 多轮补全状态机、降级判定、Guard 检查
    components:
      - intake-orchestrator(主流程编排)
      - multi-turn-state-store(Redis,会话状态)
      - guard-checker(GUARD-001 实现)
  - name: AI 推理层
    responsibility: 调用内网 LLM / ASR
    components:
      - llm-client(调 vLLM,Dify Workflow)
      - asr-client(调 FunASR)
  - name: 字典层
    responsibility: 实体回查 / 别名映射
    components:
      - dict-cache(本地 LRU,5 min TTL)
      - dict-rpc(seat-dictionary-service 客户端)
  - name: 可观测层
    responsibility: trace / metric / log
    components:
      - trace-emitter(X-Trace-Id 透传)
      - metric-emitter(METRIC-001..003)
      - audit-logger(GUARD-001 审计)
component-ownership:
  intake-orchestrator: 开发.赵六
  llm-client: 开发.赵六 + 算法.周八
  asr-client: 开发.赵六
  dict-rpc: 开发.赵六
```

---

## ARCH-003:端到端数据流

```yaml
id: ARCH-003
status: draft
type: dataflow
related-pm:
  - REQ-FN-NLP-001
  - REQ-NFR-PERF-001
flow-name: 文本指令解析(主路径)
total-budget-ms: 5000
steps:
  - step: 1
    component: api-gateway
    action: 鉴权 + 注入 X-Trace-Id
    budget-ms: 100
  - step: 2
    component: nlp-controller
    action: 输入长度校验(≤ 200)+ 限流
    budget-ms: 50
  - step: 3
    component: intake-orchestrator
    action: 创建会话 + 加载多轮上下文
    budget-ms: 100
  - step: 4
    component: llm-client
    action: 调用 vLLM 推理(意图 + 实体)
    budget-ms: 3500
    fallback: 超时 8s → 触发 ACC-NLP-FALLBACK
  - step: 5
    component: dict-rpc
    action: 实体回查工位字典
    budget-ms: 800
    fallback: 超时 2s → 视为不可用,降级或多轮补全
  - step: 6
    component: guard-checker
    action: 置信度判定 + 安全检查
    budget-ms: 100
  - step: 7
    component: nlp-controller
    action: 输出结构化 JSON + 上报 metric
    budget-ms: 100
  - step: 8
    component: trace-emitter
    action: 完整 trace 落 ELK
    budget-ms: 50(异步,不计入端到端)
note: 步骤 8 异步,步骤 1-7 累计预算 ≤ 4750 ms,留 250 ms 缓冲。
```

### 调用时序图

```mermaid
sequenceDiagram
  participant U as 员工
  participant W as 企业微信
  participant C as nlp-controller
  participant O as orchestrator
  participant L as llm-client
  participant D as dict-rpc
  participant G as guard-checker

  U->>W: 输入"申请明天会议工位"
  W->>C: POST /api/ai/nlp/parse + X-Trace-Id
  C->>O: 创建会话
  O->>L: 推理请求
  L-->>O: intent + entities + confidence
  O->>D: 实体回查
  D-->>O: 字典命中/未命中
  O->>G: 置信度 + 安全检查
  alt 高置信 + 字典命中
    G-->>O: pass
    O-->>C: 结构化 JSON
    C-->>W: 200 OK + trace_id
    W-->>U: 显示解析结果
  else 低置信 / 字典未命中
    G-->>O: 触发多轮 / fallback
    O-->>C: fallback 响应
    C-->>W: 跳转表单 + 保留输入
  end
```

---

## ARCH-004:降级与超时策略

```yaml
id: ARCH-004
status: draft
type: resilience
related-pm:
  - ACC-NLP-FALLBACK
  - GUARD-001
timeout-policy:
  - call: llm-client.parse
    timeout-ms: 8000
    retry: 0(不重试,直接降级)
  - call: asr-client.transcribe
    timeout-ms: 8000
    retry: 1(单次重试,间隔 500 ms)
  - call: dict-rpc.lookup
    timeout-ms: 2000
    retry: 1
circuit-breaker:
  - target: llm-client
    failure-threshold: 5 次连续失败
    half-open-after: 30s
  - target: asr-client
    failure-threshold: 5 次连续失败
    half-open-after: 30s
fallback-chain:
  - trigger: AI 服务超时 / 5xx / 熔断打开
    action: 跳转表单 + 保留输入 + 上报 ALERT-002
    related-acc: ACC-NLP-FALLBACK
  - trigger: 字典回查超时
    action: 多轮补全(让用户从下拉列表选择)
    related-acc: ACC-NLP-MULTI-TURN
  - trigger: 多轮 > 3 轮仍未完成
    action: 跳转表单
    related-acc: ACC-NLP-FALLBACK
hard-constraint: AI 不可用必须降级到手动模式(AGENTS.md §Hard Constraints)
```

---

## ARCH-005:网络与数据边界

```yaml
id: ARCH-005
status: draft
type: security
related-pm:
  - REQ-SEC-NLP-001
  - ACC-SEC-NETWORK
network-boundary:
  inbound: 仅企业 SSO 内网入口
  outbound: 内网集群内部互联(LLM / ASR / 字典 / Redis)
  no-public-egress: true
  enforcement: K8s NetworkPolicy + egress-firewall
data-classification:
  user-input: 包含 PII(可能含工号 / 部门 / 时间),按"内部"等级
  trace-log: 入库前脱敏(手机号 / 邮箱 / 工号 mask)
  audio: 临时文件,处理完即删,最长 24 小时
encryption:
  in-transit: HTTPS(内网 mTLS)
  at-rest: 数据库与对象存储默认 KMS 加密
secret-management:
  storage: K8s Secret + Vault
  rotation: 每 90 天
audit:
  what: 所有 /api/ai/* 调用 + 模型版本 + 置信度
  retention-days: 90
  store: 内部 ELK + S3 冷存
hard-constraint: AGENTS.md §Hard Constraints "AI 模型与数据不出企业内网"
```

---

## ARCH-006:可观测性

```yaml
id: ARCH-006
status: draft
type: observability
related-pm:
  - ACC-OBS-TRACE
  - METRIC-001
  - METRIC-002
  - METRIC-003
  - ALERT-001
  - ALERT-002
  - ALERT-003
trace:
  protocol: OpenTelemetry
  trace-id-header: X-Trace-Id
  coverage-target: trace_id_coverage = 1.0
  sample-rate: 1.0(本期不采样)
metrics:
  - METRIC-001(业务): seat_apply.nlp_parse_invoked
  - METRIC-002(AI 质量): seat_apply.nlp_quality
  - METRIC-003(技术健康): seat_apply.nlp_health
log-pipeline:
  - producer: 各组件 stdout(结构化 JSON)
  - shipper: Filebeat
  - store: ELK + S3 冷存(90 天)
alerts:
  - ALERT-001: P95 延迟告警(rollout.md)
  - ALERT-002: Fallback 触发率告警
  - ALERT-003: AI 可用性告警
dashboard:
  business: 上线 / 灰度 / 降级 / 完成率
  ai-quality: 准确率 / 置信度分布 / 类别级
  technical: 延迟 / 字典回查 / 模型版本
```

---

## 共享决策:服务栈与模型选型

具体技术选型(LLM 框架、ASR 引擎、Redis vs 内存状态机等)归 [adr.md](adr.md):

- ADR-001:NLP 解析模型方案(LLM vs 微调 BERT vs 混合)
- ADR-002:多轮会话状态存储(Redis vs 内存)
- ADR-003:语音转写引擎选型(FunASR vs 其他内网 ASR)
- ADR-004:工位字典访问模式(本地缓存 vs 直查)

## 共享决策:NFR 实现策略

详见 [quality-attributes.md](quality-attributes.md)(本档为 ○ 选填,本 change 已起草以做完整样板)。

## 禁止

- 不写 capability 内部实现细节(归 design.md)。
- 不重复定义 NFR 数字(归 nfr.md)。
- 不写代码片段或类签名。
