---
package: <change-name 或 PRD-ID>
version: 1.0
status: draft
owner: 架构.<姓名>
reviewer: 产品.<姓名>, 开发.<姓名>, 测试.<姓名>
last-reviewed: YYYY-MM-DD
sources:
  - openspec/changes/<name>/requirements.md
  - openspec/changes/<name>/acceptance.md
  - openspec/changes/<name>/nfr.md
  - AGENTS.md §Stack / §Hard Constraints
notes: |
  架构层 SSoT。只写跨 capability 决策,不重复 PRD,不写 capability 内部实现。
---

# 系统架构: <名称>

<!--
原则:
- 单一职责: 跨 capability 决策才进本文。
- 引用而不重写: REQ-*/ACC-*/NFR-* 通过 ID 引用,绝不复制内容。
- 决策可追溯: 关键决策有 adr.md 条目,在本文末尾的"ADR 索引"列出。
- AI 守门: AI capability 必填降级路径。
-->

## 索引

| ID | 名称 | 类型 | 关联 |
| :--- | :--- | :--- | :--- |
| ARCH-001 | 系统分层 | layering | REQ-NFR-COMPAT-001 |
| ARCH-010 | NLP 集成 | integration | REQ-FN-NLP-001 |
| ARCH-020 | 全局降级 | degradation | ACC-NLP-FALLBACK, REQ-NFR-AVAIL-001 |
| ARCH-030 | 可观测体系 | observability | REQ-NFR-OBS-001 |
| ARCH-040 | 安全体系 | security | REQ-NFR-SEC-001 |
|  |  |  |  |

---

## ARCH-001: 系统分层

### 系统目标

<!-- trace 到 requirements.md,不重写,用 ID 引用。 -->

- 实现 REQ-FN-NLP-001 / REQ-FN-REC-001 / REQ-FN-ASSIGN-* 等业务能力
- 满足 REQ-NFR-PERF-001 / REQ-NFR-AVAIL-001 / REQ-NFR-SEC-001 等非功能约束

### 分层图

```mermaid
flowchart TB
    subgraph FE["前端 (Vue 3 + TS)"]
        ui[Web UI]
        chat[对话入口]
    end
    subgraph BE["后端 (Java 17 + Spring Boot 3)"]
        api[API Gateway]
        biz[业务服务]
        intake[NLP Intake 服务]
    end
    subgraph AI["AI 服务 (Python 3.10 + FastAPI)"]
        nlp[NLP 推理]
        rec[推荐引擎]
        rag[RAG 检索]
    end
    subgraph DATA["数据层"]
        mysql[(MySQL 8 业务)]
        milvus[(Milvus 向量)]
        redis[(Redis 缓存)]
        kafka[Kafka 消息]
    end

    ui --> api
    chat --> api
    api --> biz
    api --> intake
    intake --> nlp
    biz --> rec
    biz --> rag
    nlp --> mysql
    rec --> milvus
    rag --> milvus
    biz --> mysql
    biz --> redis
    biz --> kafka
```

### 关键边界

| 边界 | 本文定义? | 责任方 |
| :--- | :---: | :--- |
| 前后端 API 协议 | ✅ | 架构 |
| 后端 ↔ AI 服务调用契约 | ✅ | 架构 |
| NLP 模型选择 (本地化 vs 公网) | ✅ ADR-001 | 架构 |
| capability 内部表结构 | ❌ | 开发 design.md |
| capability 内部业务规则 | ❌ | PM requirements.md |

---

## ARCH-010: NLP 集成

### 上游引用

- 实现需求: REQ-FN-NLP-001
- 验收门禁: ACC-NLP-LATENCY / ACC-NLP-ACCURACY / ACC-NLP-FALLBACK

### 集成图

```mermaid
sequenceDiagram
    participant U as 用户
    participant FE as 前端
    participant API as API Gateway
    participant INT as Intake 服务
    participant NLP as NLP 服务
    participant KF as Kafka
    participant DB as MySQL

    U->>FE: 自然语言申请
    FE->>API: POST /intake/parse {text, traceId}
    API->>INT: 转发 (含 traceId)
    INT->>NLP: gRPC parse(text)
    Note over NLP: 4s 超时 (ARCH-020 熔断)
    NLP-->>INT: {intent, entities, confidence}
    alt 成功
        INT->>KF: 异步落 ai_parse_log
        INT->>DB: 写 application 草稿
        INT-->>FE: 200 + 解析结果
    else NLP 不可用
        INT-->>FE: 503 fallback=manual
        Note over FE: ARCH-020 降级到手动表单
    end
```

### 共享接口契约

| 接口 | 协议 | Request | Response | 错误 |
| :--- | :--- | :--- | :--- | :--- |
| /intake/parse | HTTP/JSON | `{text, user_role, traceId}` | `{intent, entities, confidence}` | 503 fallback |
| AI 服务 parse | gRPC | `ParseRequest{text}` | `ParseResponse{intent, entities, confidence}` | DEADLINE_EXCEEDED |

---

## ARCH-020: 全局降级

### 上游引用

- ACC-NLP-FALLBACK / REQ-NFR-AVAIL-001
- AGENTS.md §Hard Constraints (AI 不可用必须降级)

### 策略

| 子系统 | 探测条件 | 降级路径 | 恢复 |
| :--- | :--- | :--- | :--- |
| NLP | 超时 4s / 5xx / 网络不可达 | 手动表单 + `ai_fallback_log` | 健康检查恢复后自动切回 |
| 推荐 | 超时 2s / 引擎错误 | 默认排序 (空间号升序) | 同上 |
| RAG | 超时 3s / 向量库不可达 | 关键词全文检索 | 同上 |

### AI-Boundary

- 不允许"AI 不可用 → 阻塞业务"。
- 降级路径必须在主路径之外的代码分支,经独立测试 (ACC-NLP-FALLBACK)。
- 全部降级事件落 `ai_fallback_log`,采样率 100%。

---

## ARCH-030: 可观测体系

### 上游引用

- REQ-NFR-OBS-001 / AGENTS.md §Ops (无 traceId 链路无法排障)

### 设计

- traceId 在前端生成 (UUID v7),贯穿所有跨服务调用。
- AI 服务调用必填 traceId,缺则拒绝处理。
- 日志: ELK,字段强约束 (`level`/`ts`/`traceId`/`service`/`spanId`)。
- Metric: Prometheus,业务指标按 capability 命名空间隔离。
- Trace: OpenTelemetry,采样 100% (生产);开发 10%。

---

## ARCH-040: 安全体系

### 上游引用

- REQ-NFR-SEC-001 / AGENTS.md §Hard Constraints

### 设计

- 网络: 全部部署在企业内网 K8s。
- 模型权重: 内网 model registry,不签入 Git。
- 鉴权: JWT + 网关侧统一校验。
- 加密: 静态数据 AES-256,传输 TLS 1.3 (内网仍开 mTLS)。
- 严禁: 公网 LLM / SaaS / 外部 API。

---

## ADR 索引

| ADR | 标题 | 状态 |
| :--- | :--- | :--- |
| ADR-001 | NLP 模型本地化选型 | accepted |
| ADR-002 | 向量库选型 (Milvus vs Qdrant) | accepted |
| ADR-003 | Kafka topic 命名与环境前缀 | accepted |
|  |  |  |

详见 [adr.md](./adr.md)。

---

## Quality Attributes 索引

| QA | 关联 NFR | 实现策略摘要 |
| :--- | :--- | :--- |
| QA-PERF-001 | REQ-NFR-PERF-001 | ASR 流式 + 模型本地 + 并发池 |
| QA-AVAIL-001 | REQ-NFR-AVAIL-001 | 三级降级,主路径无 AI 依赖 |
| QA-OBS-001 | REQ-NFR-OBS-001 | traceId 强制 + ELK + OTel |
|  |  |  |

详见 [quality-attributes.md](./quality-attributes.md)。

---

## ARCH-<NEXT>: <下一个架构主题>

<!-- 复制上方区块结构,补全字段。 -->
