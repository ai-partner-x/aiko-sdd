"""PD 验收 E2E — TC-PAY-API-E2E-002 / ACC-PAY-FLOW-001.

trace:
  - openspec/changes/payment-pd/acceptance.mdx#ACC-PAY-FLOW-001
  - openspec/changes/payment-test/test-cases.mdx#TC-PAY-API-E2E-002
"""

import pytest

from payment_service.signature import sign_callback

AUTH = {"Authorization": "Bearer demo-api-key"}


async def _create_pending(client):
    await client.post(
        "/api/orders",
        json={"orderId": "ORD-1001", "amount": 99.5, "payerId": "USER-01"},
        headers=AUTH,
    )
    pay_resp = await client.post(
        "/api/payments",
        json={"orderId": "ORD-1001", "amount": 99.5, "payerId": "USER-01"},
        headers=AUTH,
    )
    return pay_resp.json()


@pytest.mark.asyncio
async def test_pending_to_paid_idempotent(client):
    payment = await _create_pending(client)
    payment_id = payment["paymentId"]
    channel_txn_id = "CH-FULL-001"
    signature = sign_callback(payment_id, channel_txn_id)

    callback_resp = await client.post(
        "/api/payments/callback",
        json={"paymentId": payment_id, "channelTxnId": channel_txn_id, "signature": signature},
    )
    assert callback_resp.status_code == 200
    assert callback_resp.json()["status"] == "paid"

    order_resp = await client.get("/api/orders/ORD-1001", headers=AUTH)
    assert order_resp.json()["status"] == "paid"

    duplicate_resp = await client.post(
        "/api/payments/callback",
        json={"paymentId": payment_id, "channelTxnId": channel_txn_id, "signature": signature},
    )
    assert duplicate_resp.status_code == 200
    assert duplicate_resp.json()["status"] == "paid"

    pay_resp = await client.get(f"/api/payments/{payment_id}", headers=AUTH)
    assert pay_resp.json()["channelTxnId"] == channel_txn_id
