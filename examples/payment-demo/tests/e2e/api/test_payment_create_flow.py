"""PD 验收 E2E — TC-PAY-API-E2E-001 / ACC-PAY-CREATE-001.

trace:
  - openspec/changes/payment-pd/acceptance.mdx#ACC-PAY-CREATE-001
  - openspec/changes/payment-test/test-cases.mdx#TC-PAY-API-E2E-001
"""

import pytest

from payment_service.signature import sign_callback

AUTH = {"Authorization": "Bearer demo-api-key"}


@pytest.mark.asyncio
async def test_order_to_pending(client):
    order_resp = await client.post(
        "/api/orders",
        json={"orderId": "ORD-1001", "amount": 99.5, "payerId": "USER-01"},
        headers=AUTH,
    )
    assert order_resp.status_code == 201

    pay_resp = await client.post(
        "/api/payments",
        json={"orderId": "ORD-1001", "amount": 99.5, "payerId": "USER-01"},
        headers=AUTH,
    )
    assert pay_resp.status_code == 201
    payment = pay_resp.json()
    assert payment["status"] == "pending"
    payment_id = payment["paymentId"]

    get_pay = await client.get(f"/api/payments/{payment_id}", headers=AUTH)
    assert get_pay.status_code == 200
    assert get_pay.json()["status"] == "pending"

    get_order = await client.get("/api/orders/ORD-1001", headers=AUTH)
    assert get_order.status_code == 200
    assert get_order.json()["status"] == "pending"
    assert get_order.json()["paymentId"] == payment_id
