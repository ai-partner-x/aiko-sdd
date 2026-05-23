"""PD E2E — TC-SC-API-E2E-001 / ACC-SC-FLOW-001."""

import pytest

AUTH = {"Authorization": "Bearer demo-api-key"}


@pytest.mark.asyncio
async def test_product_to_pending(client):
    products = await client.get("/api/products", headers=AUTH)
    assert products.status_code == 200
    items = products.json()["items"]
    assert len(items) >= 1
    product_id = items[0]["productId"]

    order_resp = await client.post(
        "/api/orders",
        json={"productId": product_id, "payerId": "USER-01"},
        headers=AUTH,
    )
    assert order_resp.status_code == 201
    order = order_resp.json()
    assert order["status"] == "pending"
    assert order["amount"] == items[0]["price"]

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
    assert payment["status"] == "pending"

    get_order = await client.get(f"/api/orders/{order['orderId']}", headers=AUTH)
    assert get_order.json()["paymentId"] == payment["paymentId"]
