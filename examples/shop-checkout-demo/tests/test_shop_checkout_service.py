"""Capability tests — shop-checkout dev spec."""

import pytest

from shop_checkout_service.db import connect
from shop_checkout_service.order_repository import OrderRepository
from shop_checkout_service.payment_repository import PaymentError, PaymentRepository
from shop_checkout_service.product_repository import ProductRepository
from shop_checkout_service.signature import sign_callback, verify_callback_signature


@pytest.fixture
def repos():
    conn = connect(":memory:")
    return {
        "products": ProductRepository(conn),
        "orders": OrderRepository(conn),
        "payments": PaymentRepository(conn),
    }


class TestUnknownProduct:
    def test_create_order_unknown_product(self, repos):
        with pytest.raises(KeyError):
            repos["products"].get("PROD-999")


class TestAmountMismatch:
    def test_payment_amount_mismatch(self, repos):
        product = repos["products"].get("PROD-001")
        order = repos["orders"].create_from_product(
            product.product_id, product.name, product.price, "USER-01"
        )
        with pytest.raises(PaymentError) as exc:
            repos["payments"].create(
                order.order_id,
                1.0,
                "USER-01",
                expected_amount=order.amount,
            )
        assert exc.value.code == "AMOUNT_MISMATCH"


class TestCallbackIdempotency:
    def test_duplicate_callback_idempotent(self, repos):
        product = repos["products"].get("PROD-001")
        order = repos["orders"].create_from_product(
            product.product_id, product.name, product.price, "USER-01"
        )
        payment = repos["payments"].create(
            order.order_id, order.amount, "USER-01", expected_amount=order.amount
        )
        channel = "CH-001"
        first = repos["payments"].mark_paid(payment.payment_id, channel)
        second = repos["payments"].mark_paid(payment.payment_id, channel)
        assert first.status == "paid"
        assert second.status == "paid"
        assert verify_callback_signature(payment.payment_id, channel, sign_callback(payment.payment_id, channel))
