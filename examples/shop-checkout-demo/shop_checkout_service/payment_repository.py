from __future__ import annotations

import sqlite3
import uuid
from dataclasses import dataclass
from typing import Any


class PaymentError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class PaymentRecord:
    payment_id: str
    order_id: str
    amount: float
    payer_id: str
    status: str
    channel_txn_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "paymentId": self.payment_id,
            "orderId": self.order_id,
            "amount": self.amount,
            "payerId": self.payer_id,
            "status": self.status,
            "channelTxnId": self.channel_txn_id,
        }


class PaymentRepository:
    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn

    def create(
        self,
        order_id: str,
        amount: float,
        payer_id: str,
        *,
        expected_amount: float | None = None,
    ) -> PaymentRecord:
        if amount <= 0:
            raise PaymentError("INVALID_REQUEST", "amount must be greater than 0")
        if expected_amount is not None and amount != expected_amount:
            raise PaymentError("AMOUNT_MISMATCH", "payment amount does not match order")

        payment_id = f"PAY-{uuid.uuid4().hex[:12].upper()}"
        self._conn.execute(
            """
            INSERT INTO payment_order (payment_id, order_id, amount, payer_id, status)
            VALUES (?, ?, ?, ?, 'pending')
            """,
            (payment_id, order_id, amount, payer_id),
        )
        self._conn.commit()
        return self.get(payment_id)

    def get(self, payment_id: str) -> PaymentRecord:
        row = self._conn.execute(
            "SELECT * FROM payment_order WHERE payment_id = ?",
            (payment_id,),
        ).fetchone()
        if row is None:
            raise PaymentError("NOT_FOUND", f"payment {payment_id} not found", 404)
        return _row_to_record(row)

    def mark_paid(self, payment_id: str, channel_txn_id: str) -> PaymentRecord:
        current = self.get(payment_id)
        if current.status == "paid" and current.channel_txn_id == channel_txn_id:
            return current
        if current.status == "paid" and current.channel_txn_id != channel_txn_id:
            raise PaymentError("CONFLICT", "payment already paid with different channel txn", 409)

        self._conn.execute(
            """
            UPDATE payment_order
            SET status = 'paid', channel_txn_id = ?, updated_at = datetime('now')
            WHERE payment_id = ?
            """,
            (channel_txn_id, payment_id),
        )
        self._conn.commit()
        return self.get(payment_id)


def _row_to_record(row: sqlite3.Row) -> PaymentRecord:
    return PaymentRecord(
        payment_id=row["payment_id"],
        order_id=row["order_id"],
        amount=row["amount"],
        payer_id=row["payer_id"],
        status=row["status"],
        channel_txn_id=row["channel_txn_id"],
    )
