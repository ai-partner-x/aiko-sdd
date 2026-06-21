---
id: report-export-v2
schema: spec-driven
artifact: specs
change-type: m
status: draft
owner: 开发.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/report-export-v2-pd/prd.md#REQ-FN-EXPORT-001
    - openspec/changes/report-export-v2-pd/prd.md#REQ-FN-EXPORT-002
    - openspec/changes/report-export-v2-pd/prd.md#REQ-FN-EXPORT-003
    - openspec/changes/report-export-v2-pd/prd.md#REQ-FN-EXPORT-004
    - openspec/changes/report-export-v2-pd/prd.md#REQ-SEC-EXPORT-001
---

# report-export 行为规格

> 详细设计/任务见同包 dev.md；这里只写对外行为契约（delta），下游测试引用本文 Scenario。

## ADDED Requirements

### Requirement: 发起异步导出
The system SHALL 受理对报表的异步导出请求并立即返回任务 ID。(trace: REQ-FN-EXPORT-001, ACC-EXPORT-001)

#### Scenario: 受理成功
- GIVEN 用户已登录且选定报表
- WHEN 用户 POST /api/exports 提交报表与格式 xlsx
- THEN 返回 202 且含 taskId，状态 queued

#### Scenario: 导出服务不可用降级
- GIVEN 导出服务或任务队列不可用
- WHEN 用户提交导出
- THEN 返回 503 且主业务 API 保持可用 (trace: ACC-EXPORT-FALLBACK)

### Requirement: 下载中心任务与状态
The system SHALL 在下载中心展示用户导出任务及状态。(trace: REQ-FN-EXPORT-002, ACC-EXPORT-002)

#### Scenario: 列出任务与状态
- GIVEN 用户存在若干导出任务
- WHEN 用户 GET /api/exports
- THEN 返回任务列表，含 taskId 与 status(queued/generating/downloadable/failed/expired)

#### Scenario: 无任务
- GIVEN 用户无导出任务
- WHEN 用户 GET /api/exports
- THEN 返回 200 空列表

### Requirement: 下载导出文件
The system SHALL 允许下载已完成的导出文件。(trace: REQ-FN-EXPORT-003, ACC-EXPORT-003)

#### Scenario: 下载成功
- GIVEN 任务 status=downloadable
- WHEN 用户 GET /api/exports/{id}/download
- THEN 返回 200 文件流，校验和与生成结果一致

#### Scenario: 未完成不可下载
- GIVEN 任务仍在生成中
- WHEN 用户请求下载
- THEN 返回 409 EXPORT_NOT_READY

### Requirement: 保留期与过期清理
The system SHALL 在保留期到期后清理文件并标记过期。(trace: REQ-FN-EXPORT-004, ACC-EXPORT-RETENTION)

#### Scenario: 过期不可下载
- GIVEN 文件已超过保留期
- WHEN 用户请求下载
- THEN 返回 410 EXPORT_EXPIRED

#### Scenario: 保留期内可下载
- GIVEN 文件在保留期内
- WHEN 用户请求下载
- THEN 返回 200 可下载

### Requirement: 导出文件鉴权下载
The system SHALL 仅允许本人或授权角色下载导出文件。(trace: REQ-SEC-EXPORT-001, ACC-EXPORT-AUTH)

#### Scenario: 本人下载
- GIVEN 文件所属用户已登录
- WHEN 用户请求下载本人文件
- THEN 返回 200

#### Scenario: 非授权拒绝
- GIVEN 非授权用户
- WHEN 用户请求下载他人文件
- THEN 返回 403 EXPORT_FORBIDDEN
