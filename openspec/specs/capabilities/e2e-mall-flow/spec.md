# e2e-mall-flow Specification

## Purpose
TBD - created by archiving change e2e-mall-flow. Update Purpose after archive.
## Requirements
### Requirement: 用户登录与会话

The system SHALL authenticate users by account + password and gate protected APIs by session token. (trace: REQ-FN-EMF-001, ACC-EMF-LOGIN-SUCCESS)

#### Scenario: 合法账号登录成功

- **GIVEN** 数据库中存在账号 `alice` 且密码哈希正确
- **WHEN** POST `/api/login` 携带正确凭据
- **THEN** 返回 200 且响应含有效 token

#### Scenario: 非法账号登录失败

- **GIVEN** 账号 `mallory` 不存在或密码错误
- **WHEN** POST `/api/login`
- **THEN** 返回 401 且无 token

#### Scenario: 未登录访问受保护接口

- **GIVEN** 请求未携带 token
- **WHEN** GET `/api/orders` 或 POST `/api/orders`
- **THEN** 返回 401 UNAUTHORIZED

---

### Requirement: 商品浏览与下单

The system SHALL allow authenticated users to list products and submit an order in `pending_payment` state. (trace: REQ-FN-EMF-002, ACC-EMF-ORDER-PAID)

#### Scenario: 列出在售商品

- **GIVEN** 已登录用户携带有效 token
- **WHEN** GET `/api/products`
- **THEN** 返回 items 含 productId、sku、price

#### Scenario: 创建订单成功

- **GIVEN** 已登录用户选择有效 SKU 与数量 ≥ 1
- **WHEN** POST `/api/orders`
- **THEN** 返回 201 且 status=`pending_payment` 并返回 orderId

#### Scenario: fallback 未知 SKU

- **GIVEN** SKU 不存在
- **WHEN** POST `/api/orders`
- **THEN** 返回 404 且 code=`SKU_NOT_FOUND`

---

### Requirement: 订单支付与状态推进

The system SHALL complete payment via mock-pay, advance order to `paid`, and reject duplicate payment. (trace: REQ-FN-EMF-003, ACC-EMF-ORDER-PAID)

#### Scenario: mock-pay 支付成功

- **GIVEN** 订单 status=`pending_payment`
- **WHEN** POST `/api/payments/mock-pay` 携带 orderId
- **THEN** 返回 200 且 GET `/api/orders/{id}` status=`paid`

#### Scenario: 拒绝重复支付

- **GIVEN** 订单 status=`paid`
- **WHEN** 再次 POST `/api/payments/mock-pay` 同一 orderId
- **THEN** 返回 409 且 code=`ORDER_ALREADY_PAID`
