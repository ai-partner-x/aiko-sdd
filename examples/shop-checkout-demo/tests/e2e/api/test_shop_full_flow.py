"""PD E2E — TC-SC-API-E2E-002 / ACC-SC-FLOW-002."""

import pytest

from shop_checkout_service.signature import sign_callback

AUTH = {"Authorization": "Bearer demo-api-key"}


@pytest.mark.asyncio
async def test_pending_to_paid_idempotent(client):
    order_resp = await client.post(
        "/api/orders",
        json={"productId": "PROD-001", "payerId": "USER-01"},
        headers=AUTH,
    )
    order = order_resp.json()

    pay_resp = await client.post(
        "/api/payments",
        json={
            "orderId": order["orderId"],
            "amount": order["amount"],
            "payerId": "USER-01",
        },
        headers=AUTH,
    )
    payment = pay_resp.json()
    payment_id = payment["paymentId"]
    channel_txn_id = "CH-SC-001"
    signature = sign_callback(payment_id, channel_txn_id)

    cb1 = await client.post(
        "/api/payments/callback",
        json={"paymentId": payment_id, "channelTxnId": channel_txn_id, "signature": signature},
    )
    assert cb1.status_code == 200
    assert cb1.json()["status"] == "paid"

    get_order = await client.get(f"/api/orders/{order['orderId']}", headers=AUTH)
    assert get_order.json()["status"] == "paid"

    cb2 = await client.post(
        "/api/payments/callback",
        json={"paymentId": payment_id, "channelTxnId": channel_txn_id, "signature": signature},
    )
    assert cb2.status_code == 200
    assert cb2.json()["status"] == "paid"
