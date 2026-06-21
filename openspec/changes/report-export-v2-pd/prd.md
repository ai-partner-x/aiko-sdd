---
id: report-export
schema: pd-driven
change-type: m
scale: medium
status: draft
owner: 产品.示例
prototype: ./prototype          # 原型工程（html / react / vue），独立目录
---

# PRD · 异步报表导出

> 一份整体 PRD。原型见 [`./prototype`](./prototype)。下游架构/开发/测试通过本文的 `REQ-*` / `ACC-*` 引用，不重写。

## 1. 背景与目标

**VISION-001** 报表导出现在主服务里同步生成，大报表（数十万行）阻塞请求、易超时、占用主服务资源；用户导大报表页面卡死/失败，主业务被拖累。

**GOAL-001 北极星**：导出任务成功率 ≥ **99%**（基线 92%，上线后 4 周）。
- KPI：受理响应 P95 ≤ 2s ｜ Guardrail：主 API P95 回归 < 5% ｜ 失败标准：成功率 < 95% 或主 API 回归 > 10%

## 2. 用户与场景

- **PERSONA-001 运营分析师**（主）：高频导出大报表做线下分析。
- **PERSONA-002 普通用户**（次）：偶尔导出小报表。

**SCEN-001 主路径**：报表页点「导出」→ 选格式/范围 → 提交 → 受理（任务进下载中心，状态=排队）→ 后台生成 → 可下载 → 下载。交互见 `./prototype`。
**SCEN-002 异常**：导出服务/队列不可用 → 受理失败、明确提示 → 主业务不受影响。

## 3. 功能需求

### REQ-FN-EXPORT-001 发起异步导出 · `P0`
用户可对报表发起异步导出（报表、格式 xlsx/pdf、筛选范围），受理后立即返回任务 ID，不阻塞操作。
验收 → **ACC-EXPORT-001** ｜ 非目标：不支持自定义模板

### REQ-FN-EXPORT-002 下载中心任务与状态 · `P0`
下载中心集中展示当前用户导出任务及状态（排队/生成中/可下载/失败/已过期）。
验收 → **ACC-EXPORT-002**

### REQ-FN-EXPORT-003 下载导出文件 · `P0`
「可下载」任务可下载产物文件，内容与生成结果一致。验收 → **ACC-EXPORT-003**

### REQ-FN-EXPORT-004 保留期与过期清理 · `P1`
导出文件保留期默认 72h，到期自动清理并标记「已过期」，过期不可下载。验收 → **ACC-EXPORT-RETENTION**

### REQ-SEC-EXPORT-001 鉴权下载 · `P0`
导出文件仅本人/授权角色可下载，下载需鉴权，非授权请求被拒。验收 → **ACC-EXPORT-AUTH**

## 4. 非功能需求

| ID | 类别 | 目标 | 验收 |
|---|---|---|---|
| **REQ-NFR-PERF-001** | 性能 | 受理 P95 ≤ 2000ms | ACC-EXPORT-001 |
| **REQ-NFR-PERF-002** | 性能 | 主 API P95 回归 < 5% | ACC-EXPORT-ISOLATION |
| **REQ-NFR-AVAIL-001** | 可用性 | 导出服务宕机时受理 503、主业务可用 | ACC-EXPORT-FALLBACK |
| **REQ-NFR-SEC-001** | 安全 | 文件加密存储、鉴权下载、**数据不出企业内网、不调公网 SaaS** | ACC-EXPORT-AUTH |
| **REQ-NFR-OBS-001** | 可观测 | 每任务全链路 traceId + metrics | ACC-EXPORT-OBS |

## 5. 验收门禁

> 下游 spec / test 只信任这里的 `ACC-*`，每条是可断言判据。

- **ACC-EXPORT-001** 受理快速返回 ← REQ-FN-EXPORT-001, REQ-NFR-PERF-001
  `submit_ack_latency_p95_ms <= 2000 且 taskId != null`（例：提交 sales/xlsx → 1.2s 返回 taskId+queued）
- **ACC-EXPORT-002** 状态流转 ← REQ-FN-EXPORT-002　`status 依次 queued→generating→downloadable`
- **ACC-EXPORT-003** 下载一致 ← REQ-FN-EXPORT-003　`downloaded_checksum == generated_checksum`
- **ACC-EXPORT-RETENTION** 过期清理 ← REQ-FN-EXPORT-004　`age>retention 则 status=expired 且 download=410`
- **ACC-EXPORT-AUTH** 鉴权 ← REQ-SEC-EXPORT-001, REQ-NFR-SEC-001　`非授权 download == 403`
- **ACC-EXPORT-FALLBACK** 降级 ← REQ-NFR-AVAIL-001　`导出服务宕机时 submit==503 且 main_api_available==true`
- **ACC-EXPORT-ISOLATION** 主业务隔离 ← REQ-NFR-PERF-002　`导出高峰 main_api_p95_regression_pct < 5`
- **ACC-EXPORT-OBS** 可观测 ← REQ-NFR-OBS-001　`每任务有 traceId 且 metrics 已上报`

## 6. 术语

- **GLOSS-001 导出任务**（Export Job）：一次异步报表导出请求。别名 导出作业；勿用「下载任务」。
- **GLOSS-002 下载中心**（Download Center）：集中展示导出任务/状态、提供下载入口的前端模块。
- **GLOSS-003 保留期**（Retention Period）：导出文件可下载的有效时长，过期自动清理。

## 7. 上线（精简）

- **灰度** `ROLL-001`：内部运营 → 全量；开关 `export.async.enabled`
- **告警** `ALERT-001`：成功率 < 99% 或降级率 > 1% → 运营 + SRE
- **回滚** `SOP-001`：关 `export.async.enabled` 回退同步导出 → 排空队列 → 通知运营
