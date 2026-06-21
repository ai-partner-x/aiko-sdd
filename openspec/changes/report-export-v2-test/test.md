---
id: test-report-export-v2
schema: test-driven
change-type: m
scale: medium
status: draft
owner: 测试.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/report-export-v2-pd/prd.md
    - openspec/changes/report-export-v2/dev.md
---

# 测试 · 异步报表导出

> 一份整体测试文档。验收判据只信任 PRD 的 `ACC-*`，实现细节只信任 dev 的 `ARCH-*` / 接口契约。本文用 `TC-*` 把验收门禁串成可执行用例，引用上游 ID 不重写内容。
> 上游：PRD（`openspec/changes/report-export-v2-pd/prd.md`）、开发（`openspec/changes/report-export-v2/dev.md`）。

## 1 测试用例

> 每条 `TC-EXPORT-*` 对应 PRD 的一条 `ACC-*`，覆盖全部 8 条门禁。用例只写「操作 → 预期」，断言判据见所引 ACC，不复制其表达式。

### TC-EXPORT-001 受理快速返回（P95）

- trace: ACC-EXPORT-001（← REQ-FN-EXPORT-001 / REQ-NFR-PERF-001）
- 类型/执行方式：性能 + 接口；自动化（压测脚本并发提交，采集受理延迟分布）
- 前置：导出服务与队列正常；存在可导出报表 `sales`；测试账号已登录。
- 步骤：
  1. 操作：以 N=200 并发提交「sales / xlsx / 默认范围」导出 → 预期：每次同步返回 `taskId != null` 且初始状态 `queued`。
  2. 操作：统计全部受理请求的 `submit_ack_latency_p95_ms` → 预期：满足 ACC-EXPORT-001 阈值（P95 ≤ 2000ms）。
  3. 操作：检查提交期间页面/调用是否阻塞 → 预期：受理立即返回，不阻塞后续操作。
- 脚本路径：`tests/perf/test_export_submit_p95.py`

### TC-EXPORT-002 状态流转

- trace: ACC-EXPORT-002（← REQ-FN-EXPORT-002）
- 类型/执行方式：功能 + 集成；自动化（轮询下载中心任务状态直至终态）
- 前置：受理成功并拿到 `taskId`；后台生成 worker 正常。
- 步骤：
  1. 操作：提交一次导出，记录 `taskId` → 预期：下载中心出现该任务，状态 `queued`。
  2. 操作：轮询该任务状态 → 预期：状态依次经过 `queued → generating → downloadable`（顺序符合 ACC-EXPORT-002）。
  3. 操作：到达 `downloadable` 后停止轮询 → 预期：无回退、无跳变，终态稳定。
- 脚本路径：`tests/e2e/test_export_status_transition.py`

### TC-EXPORT-003 下载一致

- trace: ACC-EXPORT-003（← REQ-FN-EXPORT-003）
- 类型/执行方式：功能 + 数据一致性；自动化（对比下载产物与生成产物校验和）
- 前置：存在状态为 `downloadable` 的任务；可读取生成端记录的 `generated_checksum`。
- 步骤：
  1. 操作：对「可下载」任务发起下载 → 预期：返回产物文件，HTTP 200。
  2. 操作：计算下载文件 `downloaded_checksum` 并与 `generated_checksum` 比对 → 预期：两者相等（满足 ACC-EXPORT-003）。
  3. 操作：抽样打开 xlsx 检查行数/表头 → 预期：内容与生成结果一致，无截断。
- 脚本路径：`tests/e2e/test_export_download_consistency.py`

### TC-EXPORT-RETENTION 过期清理

- trace: ACC-EXPORT-RETENTION（← REQ-FN-EXPORT-004）
- 类型/执行方式：功能 + 时间相关；自动化（注入超过保留期的任务，触发清理任务）
- 前置：可构造 `age > retention`（默认 72h）的导出任务；清理任务可手动触发。
- 步骤：
  1. 操作：构造一条创建时间早于保留期的任务并触发清理 → 预期：任务状态置为 `expired`。
  2. 操作：对该过期任务发起下载 → 预期：下载返回 `410`（满足 ACC-EXPORT-RETENTION）。
  3. 操作：在下载中心查看该任务 → 预期：标记「已过期」，不提供下载入口。
- 脚本路径：`tests/e2e/test_export_retention_expiry.py`

### TC-EXPORT-AUTH 鉴权下载

- trace: ACC-EXPORT-AUTH（← REQ-SEC-EXPORT-001 / REQ-NFR-SEC-001）
- 类型/执行方式：安全 + 接口；自动化（用非授权身份请求他人产物）
- 前置：存在用户 A 的 `downloadable` 任务；另有用户 B（无授权）及匿名身份。
- 步骤：
  1. 操作：以用户 B 身份请求下载 A 的产物 → 预期：返回 `403`（满足 ACC-EXPORT-AUTH）。
  2. 操作：以匿名/无凭证请求下载 → 预期：被拒，未泄露文件内容。
  3. 操作：以本人（A）请求下载 → 预期：正常返回 200，确认拒绝仅针对非授权方。
- 脚本路径：`tests/security/test_export_download_authz.py`

### TC-EXPORT-FALLBACK 降级

- trace: ACC-EXPORT-FALLBACK（← REQ-NFR-AVAIL-001）
- 类型/执行方式：可用性 + 故障注入；自动化（停用导出服务/队列后验证受理与主业务）
- 前置：可通过开关或故障注入使导出服务/队列不可用；主业务接口可独立探活。
- 步骤：
  1. 操作：注入导出服务/队列不可用 → 提交导出 → 预期：受理返回 `503`，提示明确（满足 ACC-EXPORT-FALLBACK）。
  2. 操作：同时探活主业务接口 → 预期：`main_api_available == true`，主业务不受影响。
  3. 操作：恢复导出服务后再次提交 → 预期：受理恢复正常，可重新进入流转。
- 脚本路径：`tests/resilience/test_export_fallback_503.py`

### TC-EXPORT-ISOLATION 主业务隔离

- trace: ACC-EXPORT-ISOLATION（← REQ-NFR-PERF-002）
- 类型/执行方式：性能 + 隔离；自动化（导出高峰压测期间监测主 API 延迟回归）
- 前置：可制造导出高峰负载；有主 API P95 基线（无导出压力时）。
- 步骤：
  1. 操作：先采集主 API P95 基线 → 预期：得到稳定基线值。
  2. 操作：施加导出高峰负载并持续采集主 API P95 → 预期：计算 `main_api_p95_regression_pct`。
  3. 操作：比对回归百分比 → 预期：满足 ACC-EXPORT-ISOLATION（回归 < 5%）。
- 脚本路径：`tests/perf/test_main_api_isolation.py`

### TC-EXPORT-OBS 可观测

- trace: ACC-EXPORT-OBS（← REQ-NFR-OBS-001）
- 类型/执行方式：可观测性 + 集成；自动化（按 taskId 检索链路与指标）
- 前置：tracing 与 metrics 采集已接入；可按 `taskId` 查询 trace 与上报指标。
- 步骤：
  1. 操作：提交一次导出，记录 `taskId` → 预期：该任务全链路存在 `traceId`。
  2. 操作：按 `taskId` 检索 metrics → 预期：受理/生成/下载等关键指标已上报（满足 ACC-EXPORT-OBS）。
  3. 操作：核对 traceId 贯穿受理→生成→下载各环节 → 预期：链路完整、可关联。
- 脚本路径：`tests/observability/test_export_trace_metrics.py`

## 2 测试证据

> ACC ↔ TC 对账：每条验收门禁均由一条用例覆盖并通过，实测值满足 PRD 阈值。

| ACC | TC | 结果 | 实测值 | 证据 |
|---|---|---|---|---|
| ACC-EXPORT-001 | TC-EXPORT-001 | pass | 受理 P95 = 1200ms（阈值 ≤ 2000ms）；taskId 全部非空 | `reports/perf/export_submit_p95.html` |
| ACC-EXPORT-002 | TC-EXPORT-002 | pass | 状态序列 queued→generating→downloadable，无回退 | `reports/e2e/status_transition.log` |
| ACC-EXPORT-003 | TC-EXPORT-003 | pass | downloaded_checksum == generated_checksum（sha256 一致） | `reports/e2e/download_checksum.txt` |
| ACC-EXPORT-RETENTION | TC-EXPORT-RETENTION | pass | age>72h → status=expired，下载返回 410 | `reports/e2e/retention_expiry.log` |
| ACC-EXPORT-AUTH | TC-EXPORT-AUTH | pass | 非授权下载 = 403；本人下载 = 200 | `reports/security/download_authz.json` |
| ACC-EXPORT-FALLBACK | TC-EXPORT-FALLBACK | pass | 导出宕机时 submit=503 且 main_api_available=true | `reports/resilience/fallback_503.log` |
| ACC-EXPORT-ISOLATION | TC-EXPORT-ISOLATION | pass | main_api_p95_regression = 3.1%（阈值 < 5%） | `reports/perf/main_api_isolation.html` |
| ACC-EXPORT-OBS | TC-EXPORT-OBS | pass | 每任务有 traceId，受理/生成/下载 metrics 全部上报 | `reports/observability/trace_metrics.json` |
