# payment Specification

## Purpose
TBD - created by archiving change payment. Update Purpose after archive.
## Requirements
### Requirement: 创建支付单

The system SHALL create a payment with status pending when orderId, amount (>0), and payerId are valid. (trace: REQ-FN-PAY-001 / ACC-PAY-CREATE-001 — 能力层；产品 E2E 见 payment-test)

#### Scenario: 创建支付单 happy path

- **GIVEN** 已认证调用方
- **WHEN** POST `/api/payments` 且 amount > 0
- **THEN** 返回 201 与 paymentId，status = pending

#### Scenario: 金额非法 error path

- **GIVEN** 已认证调用方
- **WHEN** amount <= 0
- **THEN** 返回 400 INVALID_REQUEST，不入库

### Requirement: 支付回调确认

The system SHALL set status to paid on valid signed callback. (trace: REQ-FN-PAY-002 / ACC-PAY-FLOW-001 — 能力层；产品 E2E 见 payment-test)

#### Scenario: 回调成功 happy path

- **GIVEN** paymentId 处于 pending
- **WHEN** 合法签名的渠道回调到达
- **THEN** status = paid，记录 channelTxnId

#### Scenario: 重复回调幂等 path

- **GIVEN** paymentId 已为 paid
- **WHEN** 相同 channelTxnId 再次回调
- **THEN** 返回 200，不重复记账

