---
id: architecture-report-export-v2
schema: arch-driven
change-type: m
scale: medium
status: draft
owner: 架构.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/report-export-v2-pd/prd.md
---

# 架构 · 异步报表导出（整体）

> 一份整体架构文档。本文只定义**服务边界、跨服务集成、关键决策**，不重写 PRD 内容。
> 上游需求/验收以 ID 引用（见 `trace.upstream` 指向的 PRD）；下游开发/测试通过本文的 `ARCH-*` / `ADR-*` 引用，不重写。

## 系统目标

本架构服务于 PRD 北极星 **GOAL-001**（导出任务成功率 ≥ 99%），并满足其功能与非功能约束：

- 功能面：**REQ-FN-EXPORT-001 / 002 / 003 / 004**、**REQ-SEC-EXPORT-001**。
- 非功能面：**REQ-NFR-PERF-001 / PERF-002 / AVAIL-001 / SEC-001 / OBS-001**。
- 验收门禁（本架构需可被下游断言）：**ACC-EXPORT-001 / 002 / 003 / ACC-EXPORT-RETENTION / ACC-EXPORT-AUTH / ACC-EXPORT-FALLBACK / ACC-EXPORT-ISOLATION / ACC-EXPORT-OBS**。

以上 ID 的具体判据见 PRD，不在此重写。本文的核心是把这些需求**用 ID 串起来落到服务拓扑与决策上**。

---

### ARCH-001 系统分层（layering）

把异步导出拆成五个职责清晰、可独立伸缩的层，让导出的重负载与主业务**物理隔离**，从架构上支撑 **REQ-NFR-PERF-002**（主 API 回归 < 5%）。

```mermaid
graph TD
    subgraph FE[前端]
        DC[下载中心模块<br/>Download Center]
    end
    subgraph BE[主后端 API]
        API[导出受理 API<br/>submit / status / download-url]
    end
    subgraph EXP[独立导出服务]
        WK[导出 Worker<br/>消费任务 · 生成产物]
    end
    subgraph MQ[任务队列]
        Q[(队列<br/>export jobs)]
    end
    subgraph OSS[对象存储]
        S[(产物文件<br/>加密存储)]
    end

    DC -->|提交导出| API
    DC -->|轮询/SSE 查询状态| API
    DC -->|鉴权后下载| API
    API -->|入队任务| Q
    Q -->|消费| WK
    WK -->|写产物| S
    WK -->|回写状态| API
    API -->|签发受控下载| S
```

层职责与对应需求：

- **前端 · 下载中心模块**：发起导出、集中展示任务状态、提供下载入口。承载 **REQ-FN-EXPORT-002 / 003**。
- **主后端 API**：受理导出请求并**快速返回 taskId**（**REQ-FN-EXPORT-001**），入队、对外暴露状态查询与受控下载入口；自身不做重型生成，保证主业务隔离（**REQ-NFR-PERF-002**）。
- **独立导出服务**：消费队列、生成报表产物、写对象存储、回写状态。重负载收敛在此层。
- **任务队列**：受理与生成之间的削峰缓冲，是隔离主业务的关键中介。
- **对象存储**：产物落地与受控下发。

#### 关键边界（本架构定义 vs capability 内部）

| 关注点 | 本架构定义（跨服务边界） | capability 内部（留给开发文档） |
|---|---|---|
| 受理接口 | 存在 `submit` 接口、返回 taskId、入队语义、P95 受理目标对应 **REQ-FN-EXPORT-001 / REQ-NFR-PERF-001** | 接口具体字段校验、表单参数、入参 DTO |
| 状态查询 | 存在状态查询通道（轮询/SSE）、状态机覆盖 **REQ-FN-EXPORT-002** | 轮询间隔、SSE 帧格式、前端组件实现 |
| 生成 | 由独立导出服务消费队列生成、与主 API 隔离 | 报表渲染算法、xlsx/pdf 序列化细节 |
| 存储与下载 | 加密存储、受控下载、鉴权与保留期边界（**REQ-SEC-EXPORT-001 / REQ-FN-EXPORT-004**） | 存储路径规则、清理任务调度实现 |
| 队列 | 队列作为受理/生成解耦中介、削峰、降级触发点 | 消费并发度、重试退避参数 |

---

### ARCH-010 跨服务集成拓扑（integration）

一次成功导出的跨服务时序，覆盖**受理→入队→消费→落盘→回写→查询→下载**全链路，对应 **REQ-FN-EXPORT-001 / 002 / 003**。

```mermaid
sequenceDiagram
    participant DC as 下载中心（前端）
    participant API as 主后端 API
    participant Q as 任务队列
    participant WK as 独立导出服务
    participant S as 对象存储

    DC->>API: 提交导出（报表/格式/范围）
    API->>Q: 入队 export job
    API-->>DC: 受理成功，返回 taskId（queued）
    Note over API,DC: REQ-FN-EXPORT-001 · 不阻塞主操作

    Q->>WK: 消费 job
    WK->>WK: 生成产物（status=generating）
    WK->>S: 写加密产物文件
    WK->>API: 回写状态 downloadable

    loop 轮询 / SSE
        DC->>API: 查询任务状态
        API-->>DC: queued→generating→downloadable（REQ-FN-EXPORT-002）
    end

    DC->>API: 请求下载（带凭证）
    API->>API: 鉴权校验（REQ-SEC-EXPORT-001）
    API-->>DC: 受控下载产物（REQ-FN-EXPORT-003）
```

集成约束：

- 受理与生成**异步解耦**，主 API 不等待生成完成即返回（**REQ-FN-EXPORT-001**）。
- 状态查询通道支持**轮询与 SSE 两种**，由下载中心统一消费（**REQ-FN-EXPORT-002**）。
- 下载入口经主 API 鉴权后才签发，产物不直接裸暴露（**REQ-FN-EXPORT-003**，配合 **REQ-SEC-EXPORT-001**）。
- 全链路携带 traceId 贯穿四个服务，落 **REQ-NFR-OBS-001**。

---

### ARCH-020 全局降级（degradation）

当**独立导出服务 / 任务队列 / 对象存储**任一不可用时，受理侧**快速失败而非拖垮主业务**，落 **ACC-EXPORT-FALLBACK / REQ-NFR-AVAIL-001 / REQ-NFR-PERF-002**。

```mermaid
graph TD
    SUB[下载中心提交导出] --> CK{依赖健康?<br/>队列/导出服务/存储}
    CK -->|健康| OK[入队受理<br/>返回 taskId queued]
    CK -->|不可用| DEG[受理快速失败<br/>返回 503 + 明确提示]
    DEG --> MAIN[主业务 API 不受影响<br/>继续可用]
    OK --> MAIN
```

降级原则：

- **快速失败**：依赖不健康时受理直接返回 **503**，不排队、不重试堆积、不占用主 API 线程（对应 **ACC-EXPORT-FALLBACK** 的 `submit==503`）。
- **主业务隔离**：导出链路任何故障都不传导到主业务，主 API 保持可用（**REQ-NFR-AVAIL-001** 的 `main_api_available==true`、**REQ-NFR-PERF-002** 的隔离要求）。
- **明确提示**：受理失败对用户给出可理解的提示，对应 PRD `SCEN-002` 异常路径（提示文案细节留给开发/前端）。
- 降级触发点统一在**受理层 + 队列健康探测**，避免在生成层才发现不可用。

---

### ADR-001 独立导出服务 vs 主后端同步生成

**Context**　大报表（数十万行）生成是 CPU/内存重负载且耗时长。若在主后端同步生成，会阻塞请求、占用主服务资源，直接威胁 **REQ-NFR-PERF-001**（受理 P95 ≤ 2s）与 **REQ-NFR-PERF-002**（主 API 回归 < 5%），也无法满足 **REQ-FN-EXPORT-001** 的「立即返回不阻塞」。

**Options**
- A. 主后端同步生成（现状）：实现简单，但重负载与主业务共用资源，受理必然阻塞、易超时。
- B. 主后端异步线程内生成：受理可先返回，但生成仍占用主服务进程资源，主业务隔离不达标。
- C. **独立导出服务**：受理只入队即返回，生成在独立可伸缩服务内完成，与主业务物理隔离。

**Decision**　选 **C 独立导出服务**。主 API 只做受理与入队，把生成下沉到独立服务，从架构上同时满足受理时延与主业务隔离。

**Consequences**
- 正向：满足 **REQ-NFR-PERF-001 / PERF-002**、天然支撑 **REQ-FN-EXPORT-001** 的非阻塞受理；导出可独立扩缩容。
- 代价：引入跨服务状态回写与运维成本，需要队列与状态查询通道（由 ARCH-010 / ARCH-020 承接）。

---

### ADR-002 任务队列与对象存储选型

**Context**　需要一个受理/生成之间的削峰队列，以及产物的加密落地存储。硬约束来自 **REQ-NFR-SEC-001**：**数据不出企业内网、不调公网 SaaS**；并需在依赖宕机时支撑 **REQ-NFR-AVAIL-001** 的降级；队列是 **REQ-FN-EXPORT-001** 受理解耦的关键中介。

**Options**
- 队列：Redis Stream（内网自托管、轻量、已有运维栈） vs 公有云托管 MQ（违反不出网约束）。
- 存储：MinIO（内网自托管、S3 兼容、支持服务端加密） vs 公有云对象存储（违反不出网约束）。

**Decision**　选 **Redis Stream + MinIO**，均**企业内网自托管、产物加密、数据不出网**。

**Consequences**
- 正向：满足 **REQ-NFR-SEC-001**（内网/加密/不出网）；Redis Stream 提供消费组与削峰，支撑 **REQ-FN-EXPORT-001** 受理解耦；二者健康探测作为 **REQ-NFR-AVAIL-001** 降级触发点（见 ARCH-020）。
- 代价：自托管需自管高可用与容量；队列积压与存储水位需纳入可观测（**REQ-NFR-OBS-001**）。

---

### ADR-003 前端下载中心架构

**Context**　导出任务状态需要集中、跨多个报表 feature 复用地展示与下载，对应 **REQ-FN-EXPORT-002 / 003**。若每个报表页各自实现状态轮询与下载逻辑，会重复且状态不一致。

**Options**
- A. 各 feature 内联各自的导出状态 UI：耦合分散、状态口径不一。
- B. **统一下载中心模块 + 共享状态通道**：单一模块集中展示任务状态、统一封装轮询/SSE 与下载入口，跨 feature 复用。

**Decision**　选 **B 统一下载中心模块**，内部封装共享的状态轮询/SSE 通道，所有报表 feature 通过它发起与查看导出。

**Consequences**
- 正向：满足 **REQ-FN-EXPORT-002**（集中展示任务/状态）与 **REQ-FN-EXPORT-003**（统一下载入口）；状态口径单一，与 ARCH-010 的查询通道一一对应。
- 代价：下载中心成为前端公共依赖，需稳定其状态协议；轮询/SSE 选择与降级展示细节留给开发文档。
