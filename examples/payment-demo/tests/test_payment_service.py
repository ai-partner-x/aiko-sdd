"""Capability unit tests — trace dev spec Scenario (tasks §2).

trace:
  - openspec/changes/payment/specs/payment/spec.mdx Scenario "金额非法 error path"
  - openspec/changes/payment/specs/payment/spec.mdx Scenario "重复回调幂等 path"
"""

import pytest

from payment_service.db import connect
from payment_service.payment_repository import PaymentError, PaymentRepository
from payment_service.signature import sign_callback


@pytest.fixture
def repo():
    conn = connect(":memory:")
    return PaymentRepository(conn)


class TestInvalidAmount:
    """Scenario: 金额非法 error path (task 2.1)."""

    def test_amount_zero_rejected(self, repo):
        with pytest.raises(PaymentError) as exc:
            repo.create("ORD-1", 0, "USER-01")
        assert exc.value.code == "INVALID_REQUEST"

    def test_amount_negative_rejected(self, repo):
        with pytest.raises(PaymentError) as exc:
            repo.create("ORD-2", -1, "USER-01")
        assert exc.value.code == "INVALID_REQUEST"


class TestCallbackIdempotency:
    """Scenario: 重复回调幂等 path (task 2.2)."""

    def test_duplicate_callback_is_idempotent(self, repo):
        payment = repo.create("ORD-1001", 99.5, "USER-01")
        channel_txn_id = "CH-TXN-001"

        first = repo.mark_paid(payment.payment_id, channel_txn_id)
        second = repo.mark_paid(payment.payment_id, channel_txn_id)

        assert first.status == "paid"
        assert second.status == "paid"
        assert first.channel_txn_id == channel_txn_id
        assert second.channel_txn_id == channel_txn_id

    def test_callback_signature_roundtrip(self):
        sig = sign_callback("PAY-ABC", "CH-123")
        from payment_service.signature import verify_callback_signature

        assert verify_callback_signature("PAY-ABC", "CH-123", sig)
