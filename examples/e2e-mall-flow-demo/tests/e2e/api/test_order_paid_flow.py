"""PD E2E — TC-EMF-API-E2E-002 / ACC-EMF-ORDER-PAID.

登录 → 选 SKU 下单 pending → mock-pay 完成 → 订单 paid → 二次支付被拒。
"""

import pytest

from shop_checkout_service.app import API_KEY
from shop_checkout_service.signature import sign_callback

AUTH = {"Authorization": f"Bearer {API_KEY}"}


@pytest.mark.asyncio
async def test_order_to_paid_e2e(client):
    # 1) 列出商品 → 选第一件
    products = await client.get("/api/products", headers=AUTH)
    assert products.status_code == 200
    items = products.json()["items"]
    assert len(items) >= 1
    sku = items[0]

    # 2) 下单 → pending
    order_resp = await client.post(
        "/api/orders",
        json={"productId": sku["productId"], "payerId": "USER-01"},
        headers=AUTH,
    )
    assert order_resp.status_code == 201
    order = order_resp.json()
    assert order["status"] == "pending"
    assert order["amount"] == sku["price"]

    # 3) 创建支付单
    pay_resp = await client.post(
        "/api/payments",
        json={
            "orderId": order["orderId"],
            "amount": order["amount"],
            "payerId": "USER-01",
        },
        headers=AUTH,
    )
    assert pay_resp.status_code == 201
    payment = pay_resp.json()
    payment_id = payment["paymentId"]

    # 4) mock-pay 回调 → paid
    channel_txn = "CH-EMF-001"
    cb1 = await client.post(
        "/api/payments/callback",
        json={
            "paymentId": payment_id,
            "channelTxnId": channel_txn,
            "signature": sign_callback(payment_id, channel_txn),
        },
    )
    assert cb1.status_code == 200
    assert cb1.json()["status"] == "paid"

    get_order = await client.get(f"/api/orders/{order['orderId']}", headers=AUTH)
    assert get_order.json()["status"] == "paid"

    # 5) 二次支付（不同 channel）→ 409 拒绝重复支付
    channel_txn2 = "CH-EMF-DUPLICATE"
    cb2 = await client.post(
        "/api/payments/callback",
        json={
            "paymentId": payment_id,
            "channelTxnId": channel_txn2,
            "signature": sign_callback(payment_id, channel_txn2),
        },
    )
    assert cb2.status_code == 409
    body2 = cb2.json()
    code = body2.get("code") or body2.get("detail", {}).get("code")
    assert code == "CONFLICT"
