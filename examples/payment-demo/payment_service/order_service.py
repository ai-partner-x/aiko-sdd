from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class OrderRecord:
    order_id: str
    amount: float
    payer_id: str
    status: str = "pending"
    payment_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "orderId": self.order_id,
            "amount": self.amount,
            "payerId": self.payer_id,
            "status": self.status,
            "paymentId": self.payment_id,
        }


class OrderService:
    """In-memory order service for E2E demo flows."""

    def __init__(self) -> None:
        self._orders: dict[str, OrderRecord] = {}

    def create(self, order_id: str, amount: float, payer_id: str) -> OrderRecord:
        order = OrderRecord(order_id=order_id, amount=amount, payer_id=payer_id)
        self._orders[order_id] = order
        return order

    def get(self, order_id: str) -> OrderRecord:
        if order_id not in self._orders:
            raise KeyError(order_id)
        return self._orders[order_id]

    def link_payment(self, order_id: str, payment_id: str) -> OrderRecord:
        order = self.get(order_id)
        order.payment_id = payment_id
        return order

    def sync_payment_status(self, order_id: str, status: str) -> OrderRecord:
        order = self.get(order_id)
        order.status = status
        return order
