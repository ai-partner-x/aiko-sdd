---
id: dev-report-export-v2
schema: spec-driven
change-type: m
scale: medium
status: draft
owner: 开发.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/report-export-v2-pd/prd.md
    - openspec/changes/report-export-v2-arch/architecture.md
---

# DEV · 异步报表导出（整体开发文档）

> 一份整体 dev.md，承接 PRD 与架构。上游 `REQ-* / ACC-* / ARCH-* / ADR-*` 仅引用 ID 串联（trace），不重写内容。

## 1 方案

本次工程改动落地 PRD 的异步报表导出能力：将原同步生成路径改为「受理 + 异步生成 + 下载」三段式。后端新增**独立导出服务**承接受理与产物生成（`REQ-FN-EXPORT-001` 受理、`REQ-FN-EXPORT-003` 下载，`ACC-EXPORT-001 / ACC-EXPORT-003`），引入**消息队列**解耦受理与生成、保证主业务隔离（`ACC-EXPORT-ISOLATION`、对应 `ARCH-010`、`ADR-002`），生成产物落**对象存储**并加密存储、保留期清理（`REQ-FN-EXPORT-004 / REQ-SEC-EXPORT-001`，`ACC-EXPORT-RETENTION / ACC-EXPORT-AUTH`，对应 `ARCH-020`、`ADR-003`）。前端新增**下载中心**集中展示任务与状态、提供下载入口（`REQ-FN-EXPORT-002`，`ACC-EXPORT-002`）。整体分层与边界遵循 `ARCH-001`（异步导出 capability 总体架构），技术选型决策见 `ADR-001`（异步化与服务拆分）/ `ADR-002`（队列解耦与并发）/ `ADR-003`（对象存储与加密保留）。降级行为遵循 `ACC-EXPORT-FALLBACK`：导出服务/队列不可用时受理返回 503，主业务可用不受影响。详细字段与判据见上游，不在此重写。

## 2 行为规格

> 每条 `Requirement` 一句 SHALL，附 trace；每条至少 1 个 happy + 1 个 fallback 场景。判据以上游 `ACC-*` 为准。

### Requirement: 发起异步导出
The system SHALL 在用户提交导出请求时快速受理并返回任务 ID，不阻塞主操作；导出服务不可用时明确拒绝且不影响主业务。(trace: REQ-FN-EXPORT-001, REQ-NFR-PERF-001, ACC-EXPORT-001, ACC-EXPORT-FALLBACK)

#### Scenario: 受理成功返回任务 ID（happy）
- WHEN 用户提交 sales 报表、格式 xlsx、指定筛选范围的导出请求
- THEN 系统在 P95 ≤ 2s 内返回 202 Accepted
- AND 响应携带非空 taskId，任务以 status=queued 进入下载中心

#### Scenario: 导出服务不可用受理失败（fallback）
- WHEN 导出服务或队列不可用时用户提交导出请求
- THEN 系统返回 503 并给出明确提示
- AND 主业务 API 仍可用（main_api_available == true），不写入任务

### Requirement: 下载中心任务与状态
The system SHALL 在下载中心集中展示当前用户的导出任务及其状态流转。(trace: REQ-FN-EXPORT-002, ACC-EXPORT-002)

#### Scenario: 列表展示状态流转（happy）
- WHEN 用户打开下载中心
- THEN 系统列出该用户的导出任务
- AND 任务状态按 queued → generating → downloadable 依次流转并刷新

#### Scenario: 失败任务可见（fallback）
- WHEN 某导出任务生成失败
- THEN 该任务在下载中心以 status=failed 展示
- AND 不提供下载入口，提示用户可重试

### Requirement: 下载导出文件
The system SHALL 仅对「可下载」任务提供与生成结果一致的产物下载。(trace: REQ-FN-EXPORT-003, ACC-EXPORT-003)

#### Scenario: 下载内容一致（happy）
- WHEN 用户对 status=downloadable 的任务点击下载
- THEN 系统返回 200 并提供产物文件
- AND downloaded_checksum == generated_checksum

#### Scenario: 未完成任务拒绝下载（fallback）
- WHEN 用户对 status=queued 或 generating 的任务请求下载
- THEN 系统返回 409 Conflict
- AND 不返回任何产物字节

### Requirement: 保留期与过期清理
The system SHALL 在产物超过保留期后自动清理并标记过期，过期产物不可下载。(trace: REQ-FN-EXPORT-004, ACC-EXPORT-RETENTION)

#### Scenario: 保留期内可下载（happy）
- WHEN 产物在保留期（默认 72h）内被请求下载
- THEN 系统返回 200 并提供产物
- AND 任务保持 status=downloadable

#### Scenario: 过期清理后拒绝下载（fallback）
- WHEN 产物 age > retention 后被请求下载
- THEN 系统返回 410 Gone
- AND 任务被标记 status=expired，产物已从对象存储清理

### Requirement: 鉴权下载
The system SHALL 仅允许本人或授权角色下载导出产物，非授权请求被拒绝。(trace: REQ-SEC-EXPORT-001, REQ-NFR-SEC-001, ACC-EXPORT-AUTH)

#### Scenario: 授权用户下载（happy）
- WHEN 任务所属用户（或授权角色）携带有效凭证请求下载
- THEN 系统通过鉴权并返回 200
- AND 数据全程不出企业内网，不调用公网 SaaS

#### Scenario: 非授权请求被拒（fallback）
- WHEN 非任务所属、非授权用户请求下载该产物
- THEN 系统返回 403 Forbidden
- AND 不返回任何产物字节，记录审计日志

## 3 内部设计

> 仅描述异步导出 capability 内部实现；分层/边界引 `ARCH-*`，选型理由引 `ADR-*`。

### 数据流

```mermaid
flowchart LR
  U[用户/报表页] -->|提交导出| API[受理 API]
  API -->|入队任务消息| Q[(消息队列)]
  API -.->|写入 export_job<br/>status=queued| DB[(export_job 表)]
  Q -->|消费| W[导出 Worker]
  W -->|status=generating| DB
  W -->|写入加密产物| OS[(对象存储)]
  W -->|status=downloadable + 产物引用| DB
  DC[下载中心] -->|查询任务/状态| DB
  DC -->|鉴权后下载| OS
```

### 关键决策

- **export_job 表**：承载任务全生命周期（taskId、owner、report/format/filter、status、产物引用、checksum、createdAt/expireAt、traceId）。状态机 queued → generating → downloadable → expired，失败分支 → failed。保留期与过期清理基于 expireAt 驱动（`REQ-FN-EXPORT-004`，`ACC-EXPORT-RETENTION`）。每任务带 traceId 满足全链路可观测（`ACC-EXPORT-OBS`）。
- **队列消息**：受理 API 仅做轻量校验与入队，消息体携带 taskId 与生成参数引用；队列解耦受理与生成，是主业务隔离的关键（`ARCH-010`、`ADR-002`，`ACC-EXPORT-ISOLATION`）。队列不可用时受理快速失败回 503（`ACC-EXPORT-FALLBACK`）。
- **Worker 并发**：导出 Worker 独立部署、并发可调，消费队列生成产物；并发上限与限流隔离主业务资源，避免大报表生成拖垮主 API（`ARCH-010`，`ADR-002`）。生成完成写对象存储并回写 export_job。
- **对象存储 + 加密保留**：产物加密落对象存储，数据不出企业内网、不调公网 SaaS；保留期到自动清理（`ARCH-020`、`ADR-003`，`ACC-EXPORT-AUTH / ACC-EXPORT-RETENTION`）。下载经鉴权与一致性校验（checksum）。
- **下载中心组件**：前端模块查询 export_job 展示任务/状态、提供鉴权下载入口（`ARCH-001`，`ACC-EXPORT-002 / ACC-EXPORT-003`）。

## 4 任务

- [ ] 4.1 实现受理 API：轻量校验 + 写 export_job(queued) + 入队（spec: Requirement 发起异步导出 / ACC-EXPORT-001）
- [ ] 4.2 实现导出 Worker：消费队列、生成产物、写对象存储、回写状态（spec: Requirement 下载导出文件 / ACC-EXPORT-003）
- [ ] 4.3 实现对象存储加密存储与产物引用 + checksum 校验（ARCH-020 / ADR-003 / ACC-EXPORT-AUTH）
- [ ] 4.4 实现保留期与过期清理任务：expireAt 驱动清理 + status=expired + 下载 410（ACC-EXPORT-RETENTION）
- [ ] 4.5 实现下载鉴权：本人/授权角色校验、非授权 403、审计日志（spec: Requirement 鉴权下载 / ACC-EXPORT-AUTH）
- [ ] 4.6 实现下载中心前端：任务列表、状态流转刷新、下载入口（spec: Requirement 下载中心任务与状态 / ACC-EXPORT-002）
- [ ] 4.7 单元 + 集成测试：覆盖各 Requirement 的 happy + fallback 场景（202/503/409/410/200/403 与状态流转）
- [ ] 4.8 性能：受理 P95 ≤ 2s 压测（引 ACC-EXPORT-001）；主业务隔离回归 < 5%（引 ACC-EXPORT-ISOLATION）
- [ ] 4.9 降级演练：导出服务/队列不可用时受理 503、主业务可用（引 ACC-EXPORT-FALLBACK）
- [ ] 4.10 可观测：每任务 traceId 全链路 + metrics 上报（引 ACC-EXPORT-OBS）
- [ ] 4.11 灰度：开关 export.async.enabled，内部运营 → 全量（引 ROLL-001）
- [ ] 4.12 回滚预案：关 export.async.enabled 回退同步导出 → 排空队列 → 通知运营（引 SOP-001）
