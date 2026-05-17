---
id: nlp-command-intake-arch
schema: arch-driven
artifact: quality-attributes
version: 1
status: draft
owner: 架构.王五
reviewers:
  - 产品.李四
  - 开发.赵六
  - 安全.吴九
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/nfr.md
    - openspec/changes/nlp-command-intake-arch/architecture.md
  downstream:
    - openspec/changes/nlp-command-intake/design.md
---

# 质量属性实现策略:NLP 指令入口

本文回答**架构层用什么策略保障 nfr.md 里的目标值**。**严禁重新定义目标值**——目标只在 nfr.md。

## 索引

| ID | 目标(引 nfr) | 策略类型 | 状态 |
| :--- | :--- | :--- | :--- |
| QA-PERF-001 | REQ-NFR-PERF-001 端到端 P95 ≤ 5s | 延迟预算分配 + 缓存 | draft |
| QA-PERF-002 | REQ-NFR-PERF-002 语音 P95 ≤ 3s | 内网 ASR + 资源预留 | draft |
| QA-AVAIL-001 | REQ-NFR-AVAIL-001 fallback 100% | 多级降级链 | draft |
| QA-SEC-001 | REQ-NFR-SEC-001 / 002 网络与脱敏 | 网络隔离 + PII mask | draft |
| QA-OBS-001 | REQ-NFR-OBS-001 trace 1.0 | OpenTelemetry 全链路 | draft |

---

## QA-PERF-001:端到端解析延迟

```yaml
id: QA-PERF-001
target-from-nfr: REQ-NFR-PERF-001(parse_latency_p95_ms ≤ 5000)
strategy:
  - 子调用预算分配(详见 ARCH-003)
  - llm-client 超时 8s + 不重试,超时直接降级
  - dict-cache 5 min TTL,P50 命中本地 < 10 ms
  - guard-checker 与 metric-emitter 异步 / 极轻量
budget-allocation:
  api-gateway: 100 ms
  controller: 50 ms
  orchestrator: 100 ms
  llm-client: 3500 ms
  dict-rpc: 800 ms
  guard-checker: 100 ms
  controller-out: 100 ms
  buffer: 250 ms
verification:
  - benchmark on production-like 环境
  - 关联验收: ACC-NLP-LATENCY
related-adr:
  - ADR-001(LLM 选型决定单调用延迟)
  - ADR-004(字典缓存策略)
trace:
  upstream:
    - REQ-NFR-PERF-001
    - ARCH-003
```

---

## QA-PERF-002:语音转写延迟

```yaml
id: QA-PERF-002
target-from-nfr: REQ-NFR-PERF-002(speech_to_text_latency_p95_ms ≤ 3000)
strategy:
  - FunASR 内网部署,GPU 资源预留 30% 头部容量
  - 音频上传分片(每片 ≤ 5s),边传边转
  - 客户端长按结束自动触发,避免 silence 等待
verification:
  - 压测 + 真实语料 P95
related-adr:
  - ADR-003(FunASR 选型)
trace:
  upstream:
    - REQ-NFR-PERF-002
```

---

## QA-AVAIL-001:可用性(fallback 100%)

```yaml
id: QA-AVAIL-001
target-from-nfr: REQ-NFR-AVAIL-001(manual_fallback_availability = 1.0)
strategy:
  - 多级降级链(ARCH-004)
  - 表单路径独立部署,不依赖 NLP / AI 任何组件
  - chaos-test 每周注入 5 类 AI 故障,验证 fallback
verification:
  - 关联验收: ACC-NLP-FALLBACK
  - 数据集: fallback-scenario-suite(模拟超时 / 5xx / 低置信 / 字典失败 / 多轮超限 5 类)
related-adr:
  - ADR-002(会话状态存储,影响多轮 fallback)
trace:
  upstream:
    - REQ-NFR-AVAIL-001
    - ARCH-004
```

---

## QA-SEC-001:网络边界 + PII 脱敏

```yaml
id: QA-SEC-001
target-from-nfr:
  - REQ-NFR-SEC-001(external_llm_call_count = 0)
  - REQ-NFR-SEC-002(pii_in_log_count = 0)
strategy:
  - K8s NetworkPolicy 拒绝出公网
  - egress-firewall 规则审计
  - 日志写入前 PII mask 中间件(手机号 / 邮箱 / 工号)
  - audio 文件 24h TTL,自动清理
  - 审计日志 retention 90 天
verification:
  - 关联验收: ACC-SEC-NETWORK
  - 网络审计 7d window 持续 = 0
related-adr:
  - ARCH-005(网络与数据边界详细)
trace:
  upstream:
    - REQ-NFR-SEC-001
    - REQ-NFR-SEC-002
hard-constraint: AGENTS.md §Hard Constraints
```

---

## QA-OBS-001:trace 全覆盖

```yaml
id: QA-OBS-001
target-from-nfr:
  - REQ-NFR-OBS-001(trace_id_coverage = 1.0)
  - REQ-NFR-OBS-002(metric_emission_rate = 1.0)
strategy:
  - OpenTelemetry SDK 集成所有组件
  - X-Trace-Id header 强制透传(网关注入,缺失即拒)
  - 关键 metric 异步发射 + 失败重试
  - 仪表盘按 trace_id 可回放完整 AI 决策路径
verification:
  - 关联验收: ACC-OBS-TRACE
  - 数据集: production-traffic-1d
related-adr:
  - ARCH-006(trace / metric / log 详细)
trace:
  upstream:
    - REQ-NFR-OBS-001
    - REQ-NFR-OBS-002
```

---

## 风险点(架构视角)

- **LLM 推理延迟波动**:Qwen-2.5-14B 在 GPU 资源紧张时 P95 可能从 2.8s 升到 4s+。
  - 缓解:GPU 预留 30% 头部容量,触达预警立即扩容
- **Redis 网络抖动**:90s 短会话对 Redis 压力可忽略,但跨副本网络抖动可能击穿超时
  - 缓解:Redis 集群同 AZ 部署,P99 ≤ 50 ms 监控
- **字典服务变更**:dict-cache TTL 5 min 内字典更新看不到
  - 缓解:字典更新主动 broadcast 失效消息;缓解期内由 fallback 兜底

## 禁止

- 不重新定义目标值(归 nfr.md)
- 不写 capability 内部实现(归 design.md)
- 不写代码片段
