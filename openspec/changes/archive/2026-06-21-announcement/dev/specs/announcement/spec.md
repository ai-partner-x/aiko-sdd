---
id: announcement
schema: spec-driven
artifact: specs
change-type: m
status: draft
owner: 开发.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/announcement-pd/prd.md#REQ-FN-ANN-001
    - openspec/changes/announcement-pd/prd.md#REQ-FN-ANN-002
    - openspec/changes/announcement-pd/prd.md#REQ-FN-ANN-003
---

# announcement 行为规格

> 详细设计/任务见同包 dev.md；这里只写对外行为契约（delta），下游测试引用本文 Scenario。判据以上游 `ACC-*` 为准。

## ADDED Requirements

### Requirement: 运营发布公告
The system SHALL 受理运营发布的公告（标题/正文/生效时间/目标人群）并按目标人群定向触达在线用户。(trace: REQ-FN-ANN-001, ACC-ANN-001)

#### Scenario: 发布成功并触达目标人群
- GIVEN 运营已登录且填写标题、正文、生效时间、目标人群
- WHEN 运营 POST /api/announcements 提交公告
- THEN 返回 201 且含 announcementId，状态 published
- AND 公告仅对目标人群内的用户可见

#### Scenario: 发布时公告服务不可用降级
- GIVEN 公告服务或存储不可用
- WHEN 运营提交发布请求
- THEN 返回 503 且主业务 API 保持可用，不影响主业务 (trace: ACC-ANN-FALLBACK)

### Requirement: 用户查看公告列表
The system SHALL 向用户返回对其可见且已生效的公告列表，未读优先排序，且列表读取 P95 ≤ 1000ms。(trace: REQ-FN-ANN-002, ACC-ANN-002)

#### Scenario: 列表未读优先返回
- GIVEN 用户存在若干已生效公告且部分未读
- WHEN 用户 GET /api/announcements
- THEN 返回 200 公告列表，未读公告排在已读之前
- AND 列表响应 P95 ≤ 1000ms (trace: ACC-ANN-PERF)

#### Scenario: 公告服务不可用降级返回
- GIVEN 公告服务或存储不可用
- WHEN 用户 GET /api/announcements
- THEN 前端公告组件静默降级（空列表或缓存），主页面正常渲染 (trace: ACC-ANN-FALLBACK)

### Requirement: 标记公告已读
The system SHALL 允许用户将公告标记为已读并幂等地落地已读状态。(trace: REQ-FN-ANN-003, ACC-ANN-003)

#### Scenario: 标记已读成功且幂等
- GIVEN 用户存在一条未读公告
- WHEN 用户 POST /api/announcements/{id}/read（含重复提交）
- THEN 返回 200，read_status 置为 read=true 且记录 read_at
- AND 重复标记不报错、已读状态不重复计数

#### Scenario: 标记已读时公告服务不可用降级
- GIVEN 公告服务或存储不可用
- WHEN 用户提交标记已读请求
- THEN 返回 503 且主业务保持可用，已读状态待服务恢复后可重试 (trace: ACC-ANN-FALLBACK)
