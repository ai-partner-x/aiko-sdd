"""Capability tests — e2e-mall-flow dev spec (§2 TDD)."""

import pytest
from httpx import ASGITransport, AsyncClient

from shop_checkout_service.app import API_KEY, create_app
from shop_checkout_service.db import connect
from shop_checkout_service.order_repository import OrderRepository
from shop_checkout_service.payment_repository import PaymentError, PaymentRepository
from shop_checkout_service.product_repository import ProductRepository


@pytest.fixture
def repos():
    conn = connect(":memory:")
    return {
        "products": ProductRepository(conn),
        "orders": OrderRepository(conn),
        "payments": PaymentRepository(conn),
    }


@pytest.fixture
def client():
    app = create_app(":memory:")
    transport = ASGITransport(app=app)
    return AsyncClient(transport=transport, base_url="http://test")


class TestUnknownSkuOrder:
    """Scenario: fallback 未知 SKU → 404 SKU_NOT_FOUND."""

    @pytest.mark.asyncio
    async def test_unknown_sku_returns_404(self, client):
        resp = await client.post(
            "/api/orders",
            json={"productId": "PROD-DOES-NOT-EXIST", "payerId": "USER-01"},
            headers={"Authorization": f"Bearer {API_KEY}"},
        )
        assert resp.status_code == 404
        assert resp.json()["detail"]["code"] == "PRODUCT_NOT_FOUND"

    def test_repo_unknown_sku_raises(self, repos):
        with pytest.raises(KeyError):
            repos["products"].get("PROD-999")


class TestUnauthAccessRejected:
    """Scenario: 未登录访问受保护接口 → 401 UNAUTHORIZED."""

    @pytest.mark.asyncio
    async def test_list_products_without_token(self, client):
        resp = await client.get("/api/products")
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_create_order_without_token(self, client):
        resp = await client.post(
            "/api/orders",
            json={"productId": "PROD-001", "payerId": "USER-01"},
        )
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_wrong_token_rejected(self, client):
        resp = await client.get(
            "/api/products",
            headers={"Authorization": "Bearer not-the-real-key"},
        )
        assert resp.status_code == 401


class TestDuplicatePayRejected:
    """Scenario: 拒绝重复支付 → 已 paid 的订单再次结算被拒。"""

    def test_duplicate_paid_with_different_channel_conflict(self, repos):
        product = repos["products"].get("PROD-001")
        order = repos["orders"].create_from_product(
            product.product_id, product.name, product.price, "USER-01"
        )
        payment = repos["payments"].create(
            order.order_id, order.amount, "USER-01", expected_amount=order.amount
        )
        first = repos["payments"].mark_paid(payment.payment_id, "CH-ORIGIN")
        assert first.status == "paid"
        with pytest.raises(PaymentError) as exc:
            repos["payments"].mark_paid(payment.payment_id, "CH-SECOND-ATTEMPT")
        assert exc.value.code == "CONFLICT"
        assert exc.value.status_code == 409
