from __future__ import annotations

import sqlite3
import uuid
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class OrderRecord:
    order_id: str
    product_id: str
    product_name: str
    amount: float
    payer_id: str
    status: str
    payment_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "orderId": self.order_id,
            "productId": self.product_id,
            "productName": self.product_name,
            "amount": self.amount,
            "payerId": self.payer_id,
            "status": self.status,
            "paymentId": self.payment_id,
        }


class OrderRepository:
    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn

    def create_from_product(
        self,
        product_id: str,
        product_name: str,
        amount: float,
        payer_id: str,
    ) -> OrderRecord:
        order_id = f"ORD-{uuid.uuid4().hex[:10].upper()}"
        self._conn.execute(
            """
            INSERT INTO shop_order (order_id, product_id, product_name, amount, payer_id, status)
            VALUES (?, ?, ?, ?, ?, 'pending')
            """,
            (order_id, product_id, product_name, amount, payer_id),
        )
        self._conn.commit()
        return self.get(order_id)

    def get(self, order_id: str) -> OrderRecord:
        row = self._conn.execute(
            "SELECT * FROM shop_order WHERE order_id = ?",
            (order_id,),
        ).fetchone()
        if row is None:
            raise KeyError(order_id)
        return _row_to_order(row)

    def link_payment(self, order_id: str, payment_id: str) -> OrderRecord:
        self._conn.execute(
            """
            UPDATE shop_order
            SET payment_id = ?, updated_at = datetime('now')
            WHERE order_id = ?
            """,
            (payment_id, order_id),
        )
        self._conn.commit()
        return self.get(order_id)

    def sync_payment_status(self, order_id: str, status: str) -> OrderRecord:
        self._conn.execute(
            """
            UPDATE shop_order
            SET status = ?, updated_at = datetime('now')
            WHERE order_id = ?
            """,
            (status, order_id),
        )
        self._conn.commit()
        return self.get(order_id)


def _row_to_order(row: sqlite3.Row) -> OrderRecord:
    return OrderRecord(
        order_id=row["order_id"],
        product_id=row["product_id"],
        product_name=row["product_name"],
        amount=row["amount"],
        payer_id=row["payer_id"],
        status=row["status"],
        payment_id=row["payment_id"],
    )
