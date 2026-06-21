# purchase-order Specification

## Purpose
TBD - created by archiving change purchase-order. Update Purpose after archive.
## Requirements
### Requirement: 创建并保存采购订单

The system SHALL allow purchasers to create purchase orders via form, including supplier, line items, delivery date, urgency, remark fields. Draft and submitted orders MUST be distinguishable by status. Save P95 latency SHALL <= 3000ms. (trace: REQ-FN-PO-001 / REQ-FN-PO-012 / REQ-FN-PO-015 / REQ-FN-PO-016 / ACC-PO-FORM-001 / ACC-PO-FORM-002 / ACC-PO-FORM-003 / ACC-PO-URGENCY-001 / ACC-PO-SAVE-001)

#### Scenario: 保存草稿 happy path

- **GIVEN** 已登录的采购员处于创建表单页
- **AND** 主数据库可用
- **WHEN** 采购员填写有效供应商 + 1 行明细 + 交货日期，点击「保存草稿」
- **THEN** 系统持久化订单到 `purchase_order` 表，状态 = `draft`
- **AND** 返回订单 ID 与时间戳
- **AND** 操作落审计日志（actor / action=create / before=null / after=订单 JSON）

#### Scenario: 必填字段缺失 fallback error path

- **GIVEN** 已登录的采购员处于创建表单页
- **WHEN** 采购员未填写供应商提交保存
- **THEN** 系统返回 `400 INVALID_REQUEST`，body 含字段级错误：`supplier: required`
- **AND** 订单不入库

#### Scenario: 备注字段超长被拒

- **GIVEN** 备注字段长度限制为 500 字符
- **WHEN** 采购员填写 600 字符的备注尝试保存
- **THEN** 系统返回 `400 INVALID_REQUEST`，message=`remark exceeds 500 chars`
- **AND** 订单不入库（trace: REQ-FN-PO-016 / ACC-PO-FORM-002）

#### Scenario: 紧急程度枚举校验

- **GIVEN** 紧急程度允许 normal / urgent / critical 三个枚举值
- **WHEN** 采购员提交 urgency=invalid 的订单
- **THEN** 系统返回 `400 INVALID_REQUEST`，error=`urgency must be one of normal/urgent/critical`（trace: REQ-FN-PO-015 / ACC-PO-FORM-003 / ACC-PO-URGENCY-001）

#### Scenario: 保存性能指标

- **GIVEN** 数据集 `po-form-save-500-samples` 已准备
- **WHEN** 跑 benchmark 500 次保存
- **THEN** P95 延迟 `po_form_save_latency_p95_ms` SHALL <= 3000（trace: ACC-PO-SAVE-001 / REQ-NFR-PERF-001）

---

### Requirement: 物料明细行维护

The system SHALL allow line item add / update / delete operations within a purchase order. Each line MUST include material / qty / unit_price / subtotal fields. Order total amount MUST equal SUM(line.subtotal). At least one line item is required. (trace: REQ-FN-PO-002 / ACC-PO-LINE-001)

#### Scenario: 增删行 + 合计同步

- **GIVEN** 已存在的草稿订单 PO-100 包含 0 行明细
- **WHEN** 采购员添加一行物料（数量=3, 单价=100）并保存
- **THEN** `purchase_order_line` 插入一条记录
- **AND** `purchase_order.total_amount` 更新为 300

#### Scenario: 删除最后一行被拒

- **GIVEN** 草稿订单 PO-100 仅有 1 行明细
- **WHEN** 采购员删除唯一一行明细
- **THEN** 系统返回 `400 INVALID_REQUEST`：`lineItems: at least one required`
- **AND** 明细不入库

---

### Requirement: 提交审批工作流

The system SHALL implement state machine `draft → submitted → approved → paid` with audit log on every transition. Illegal transitions MUST return 409. Department managers MUST only approve orders within their own department. Approval list query P95 SHALL <= 3000ms. (trace: REQ-FN-PO-003 / REQ-FN-PO-004 / REQ-FN-PO-005 / ACC-PO-WORKFLOW-001 / ACC-PO-APPROVAL-001 / ACC-PO-PAYMENT-001)

#### Scenario: 提交审批 happy path

- **GIVEN** 草稿状态的订单 PO-100
- **WHEN** 采购员点击「提交审批」
- **THEN** 订单状态变更为 `submitted`
- **AND** 通知部门主管（异步队列消息）
- **AND** 操作落审计

#### Scenario: 部门主管批准

- **GIVEN** 状态为 `submitted` 的订单 PO-100，主管属于同部门
- **WHEN** 主管点击「批准」
- **THEN** 状态变更为 `approved`
- **AND** 通知财务（异步队列消息）
- **AND** 审批列表查询 P95 SHALL <= 3000ms（trace: ACC-PO-APPROVAL-001 / REQ-NFR-PERF-002）

#### Scenario: 财务付款确认

- **GIVEN** 状态为 `approved` 的订单 PO-100
- **WHEN** 财务点击「付款确认」
- **THEN** 状态变更为 `paid`
- **AND** 审计记录付款时间戳与 actor（trace: ACC-PO-PAYMENT-001）

#### Scenario: 非法状态转换错误模式枚举

- **GIVEN** 状态为 `draft` 的订单 PO-100
- **WHEN** 系统试图把状态直接置为 `paid`（跳过 submitted/approved）
- **THEN** 系统返回 `409 ILLEGAL_TRANSITION`
- **AND** 订单状态保持 `draft`
- **AND** 审计记录拒绝事件（action=reject_transition）

---

### Requirement: 审批链权限

The system SHALL enforce tenant isolation on all purchase order queries and mutations. Cross-department or cross-tenant approval attempts MUST return 403 Forbidden and audit the rejected event. (trace: REQ-SEC-PO-001 / ACC-PO-SEC-001 / ACC-PO-OBS-001)

#### Scenario: 跨部门审批被拒 happy fail path

- **GIVEN** 订单 PO-200 属于部门 B，主管 manager-A 属于部门 A
- **WHEN** manager-A 试图审批 PO-200
- **THEN** 系统返回 `403 FORBIDDEN`
- **AND** 审计记录拒绝事件（action=reject_approval）
- **AND** 订单状态保持 `submitted`

#### Scenario: 跨租户查询被拒

- **GIVEN** 用户属于租户 X，订单 PO-300 属于租户 Y
- **WHEN** 用户调用 GET /api/v1/purchase-orders/PO-300
- **THEN** 系统返回 `403 FORBIDDEN`
- **AND** 审计记录访问尝试（trace: ACC-PO-OBS-001）

---

### Requirement: 审计日志完整性

The system SHALL record all purchase order state changes via `@Auditable` AOP aspect into `purchase_order_audit` table. Audit completeness `po_audit_log_completeness` MUST equal 1.0. Audit failures MUST fall back to local file and replay within 30 minutes. Stat query P95 SHALL <= 3000ms. (trace: REQ-NFR-SEC-001 / ADR-002 / ACC-PO-SEC-001 / ACC-PO-STAT-001)

#### Scenario: 异步队列失败时降级 fallback

- **GIVEN** 审计内存队列已满
- **WHEN** 业务路径触发审计事件
- **THEN** 系统降级写本地 fallback file `/var/log/po-audit-fallback.jsonl`
- **AND** 30 分钟内 scheduler 重放到 DB
- **AND** 业务路径不阻塞（< 10ms overhead）

#### Scenario: 进程崩溃后重启 失败模式枚举

- **GIVEN** 进程意外退出，内存队列丢失但 fallback file 完整
- **WHEN** 进程重启
- **THEN** scheduler 重放 fallback file 内所有未落盘审计
- **AND** `po_audit_log_completeness` 在恢复后 == 1.0

#### Scenario: 统计查询性能

- **GIVEN** `purchase_order` 表 10 万行数据
- **WHEN** 跑 stat 查询接口（按部门聚合）
- **THEN** P95 延迟 SHALL <= 3000ms（trace: ACC-PO-STAT-001）

