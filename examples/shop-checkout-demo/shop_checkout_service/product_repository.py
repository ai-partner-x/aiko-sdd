from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class ProductRecord:
    product_id: str
    name: str
    price: float
    status: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "productId": self.product_id,
            "name": self.name,
            "price": self.price,
            "status": self.status,
        }


class ProductRepository:
    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn

    def list_active(self) -> list[ProductRecord]:
        rows = self._conn.execute(
            "SELECT * FROM product WHERE status = 'active' ORDER BY product_id"
        ).fetchall()
        return [_row_to_product(row) for row in rows]

    def get(self, product_id: str) -> ProductRecord:
        row = self._conn.execute(
            "SELECT * FROM product WHERE product_id = ?",
            (product_id,),
        ).fetchone()
        if row is None:
            raise KeyError(product_id)
        return _row_to_product(row)


def _row_to_product(row: sqlite3.Row) -> ProductRecord:
    return ProductRecord(
        product_id=row["product_id"],
        name=row["name"],
        price=row["price"],
        status=row["status"],
    )
