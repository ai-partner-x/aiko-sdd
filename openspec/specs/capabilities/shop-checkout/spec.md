# shop-checkout Specification

## Purpose
TBD - created by archiving change shop-checkout. Update Purpose after archive.
## Requirements
### Requirement: 商品目录

The system SHALL list sellable products with id, name, and price. (trace: REQ-FN-SC-001)

#### Scenario: 列出商品 happy path

- **GIVEN** 系统已初始化商品目录
- **WHEN** GET `/api/products`
- **THEN** 返回至少 1 件商品且 price > 0

#### Scenario: 未知商品 error path

- **GIVEN** 商品 PROD-999 不存在
- **WHEN** POST `/api/orders` with invalid productId
- **THEN** 返回 404 PRODUCT_NOT_FOUND

### Requirement: 从商品创建订单

The system SHALL create an order from a selected product. (trace: REQ-FN-SC-002)

#### Scenario: 从商品下单 happy path

- **GIVEN** product PROD-001 存在
- **WHEN** POST `/api/orders` { productId, payerId }
- **THEN** 返回 201，status=pending，amount 等于商品价格

### Requirement: 订单支付

The system SHALL create payment for order and handle callback idempotency. (trace: REQ-FN-SC-003)

#### Scenario: 支付金额不匹配 error path

- **GIVEN** 已存在 amount=99.5 的订单
- **WHEN** POST `/api/payments` amount 与订单不一致
- **THEN** 返回 400 AMOUNT_MISMATCH

#### Scenario: 重复回调幂等 path

- **GIVEN** payment 已 paid
- **WHEN** 相同 channelTxnId 再次回调
- **THEN** 仍 paid 且无重复记账

