---
id: dev-announcement
schema: spec-driven
change-type: m
scale: medium
status: draft
owner: 开发.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/announcement-pd/prd.md
    - openspec/changes/announcement-arch/architecture.md
---

# DEV · 站内公告（整体开发文档）

> 一份整体 dev.md，承接 PRD 与架构。上游 `GOAL-* / PERSONA-* / SCEN-* / REQ-* / ACC-* / ARCH-* / ADR-*` 仅引用 ID 串联（trace），不重写内容。

## 1 方案

本次工程改动落地 PRD 的站内公告能力，目标是把公告已读率从基线 0.4 提升至 ≥80%（`GOAL-001`），服务于运营（`PERSONA-001`）发布、用户（`PERSONA-002`）查看与已读两类角色，覆盖「发布 → 查看 → 已读」主链路（`SCEN-001`）与降级链路（`SCEN-002`）。

后端新增**独立公告服务**承接发布与读取：运营发布公告（标题/正文/生效时间/目标人群）并按目标人群定向触达（`REQ-FN-ANN-001`，`ACC-ANN-001`，对应 `ARCH-001`、`ADR-001`）；用户拉取公告列表，未读优先排序（`REQ-FN-ANN-002`，`ACC-ANN-002`）；用户标记已读并落地已读状态（`REQ-FN-ANN-003`，`ACC-ANN-003`，对应 `GLOSS-002`）。列表读取满足性能约束 P95 ≤ 1000ms（`REQ-NFR-PERF-001`，`ACC-ANN-PERF`）。公告服务/存储不可用时整体降级，不影响主业务（`REQ-NFR-AVAIL-001`，`ACC-ANN-FALLBACK`，对应 `ARCH-020`、`ADR-001`）。

前端新增**公告组件**：集中展示公告列表（未读优先）、提供已读交互入口（`REQ-FN-ANN-002 / REQ-FN-ANN-003`，对应 `ARCH-001`、`ADR-002`）；公告服务不可用时组件静默降级、主页面正常渲染（`ACC-ANN-FALLBACK`）。整体分层与边界遵循 `ARCH-001`（前端公告组件 / 公告服务 / 存储三层），集成与降级遵循 `ARCH-010`（集成）/ `ARCH-020`（降级），技术选型决策见 `ADR-001`（独立公告服务）/ `ADR-002`（前端公告组件）。术语以上游 `GLOSS-001`（公告）/ `GLOSS-002`（已读状态）为准。详细字段与判据见上游，不在此重写。

## 2 内部设计

> 仅描述公告 capability 内部实现；分层/边界引 `ARCH-*`，选型理由引 `ADR-*`。

### 数据流

```mermaid
flowchart LR
  OP[运营/发布页] -->|发布公告<br/>标题/正文/生效时间/目标人群| API[公告服务 发布 API]
  API -.->|写入 announcement<br/>status=published| DB[(announcement 表)]
  FE[前端公告组件] -->|拉取列表 未读优先| READ[公告服务 列表 API]
  READ -->|JOIN announcement<br/>+ read_status| DB
  RS[(read_status 表)] -.-> READ
  FE -->|标记已读| MARK[公告服务 已读 API]
  MARK -->|写入 read_status<br/>read=true| RS
  READ -. 服务/存储不可用 .->|降级 空列表/缓存| FE
  FE -. 主页面正常渲染 .-> U[用户]
```

### 表结构

- **announcement（公告主表）**：`id`、`title`（标题）、`content`（正文）、`effective_at`（生效时间）、`target_audience`（目标人群，如 all / 角色 / 用户分群）、`status`（draft/published/expired）、`created_by`（运营）、`created_at`、`updated_at`。生效时间与目标人群驱动定向触达（`REQ-FN-ANN-001`，`ACC-ANN-001`）。
- **read_status（已读状态表）**：`id`、`announcement_id`（FK → announcement.id）、`user_id`、`read`（bool，默认 false）、`read_at`（已读时间）。`(announcement_id, user_id)` 唯一约束，承载 `GLOSS-002` 已读状态；标记已读为幂等写（`REQ-FN-ANN-003`，`ACC-ANN-003`）。列表未读优先排序基于该表 `read` 字段（`REQ-FN-ANN-002`，`ACC-ANN-002`）。

### API

- `POST /api/announcements`：运营发布公告，入参 title/content/effectiveAt/targetAudience，返回 201 + announcementId（`REQ-FN-ANN-001`，`ACC-ANN-001`）。
- `GET /api/announcements`：用户拉取对自己可见且已生效的公告列表，未读优先排序，P95 ≤ 1000ms（`REQ-FN-ANN-002 / REQ-NFR-PERF-001`，`ACC-ANN-002 / ACC-ANN-PERF`）；服务不可用时返回降级响应，前端静默处理（`ACC-ANN-FALLBACK`）。
- `POST /api/announcements/{id}/read`：用户标记某公告已读，幂等，返回 200（`REQ-FN-ANN-003`，`ACC-ANN-003`）。

### 关键决策

- **独立公告服务**：发布/列表/已读三类能力收敛在独立服务，与主业务隔离部署，是降级不影响主业务的关键（`ARCH-001`、`ARCH-020`、`ADR-001`，`ACC-ANN-FALLBACK`）。
- **未读优先排序**：列表 API 以 `read_status.read` 为主排序键、生效时间为次序，未读置顶提升已读率目标（`ARCH-001`，`REQ-FN-ANN-002`，`ACC-ANN-002 / GOAL-001`）。
- **已读幂等写**：`(announcement_id, user_id)` 唯一约束 + upsert，重复标记不报错、不重复计数（`ACC-ANN-003`）。
- **前端公告组件降级**：组件查询列表 API 渲染公告，服务超时/失败时回退空列表或本地缓存、主页面正常渲染（`ARCH-001`、`ARCH-010`、`ARCH-020`、`ADR-002`，`ACC-ANN-FALLBACK`）。

## 3 任务

- [ ] 3.1 实现发布 API：校验 title/content/effectiveAt/targetAudience + 写 announcement(published) + 定向触达（spec: Requirement 运营发布公告 / ACC-ANN-001）
- [ ] 3.2 实现列表 API：未读优先排序、可见性/生效时间过滤、JOIN read_status（spec: Requirement 查看公告列表 / ACC-ANN-002）
- [ ] 3.3 实现已读 API：幂等 upsert read_status、唯一约束、回写 read_at（spec: Requirement 标记公告已读 / ACC-ANN-003）
- [ ] 3.4 实现前端公告组件：列表渲染（未读优先）、已读交互、降级静默（ARCH-001 / ADR-002 / ACC-ANN-FALLBACK）
- [ ] 3.5 单元 + 集成测试：覆盖各 Requirement 的 happy + fallback 场景（发布 201、列表未读优先、已读 200 幂等、降级空列表）
- [ ] 3.6 性能：列表 API P95 ≤ 1000ms 压测（引 REQ-NFR-PERF-001 / ACC-ANN-PERF）
- [ ] 3.7 降级演练：公告服务/存储不可用时列表降级、主业务可用不受影响（引 REQ-NFR-AVAIL-001 / ACC-ANN-FALLBACK）
- [ ] 3.8 灰度：开关 announcement.enabled，内部运营 → 部分用户分群 → 全量（引 SCEN-001）
- [ ] 3.9 回滚预案：关 announcement.enabled 隐藏前端公告组件 → 公告服务停写 → 通知运营（引 SCEN-002 / ACC-ANN-FALLBACK）
