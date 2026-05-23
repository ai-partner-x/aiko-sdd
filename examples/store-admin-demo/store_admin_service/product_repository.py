from __future__ import annotations

import sqlite3
import uuid
from dataclasses import dataclass


class ProductError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


@dataclass
class StoreProduct:
    product_id: str
    store_id: str
    name: str
    price: float
    stock: int

    def to_dict(self) -> dict:
        return {
            "productId": self.product_id,
            "storeId": self.store_id,
            "name": self.name,
            "price": self.price,
            "stock": self.stock,
        }


class ProductRepository:
    def __init__(self, conn: sqlite3.Connection, stores) -> None:
        self._conn = conn
        self._stores = stores

    def create(self, store_id: str, name: str, price: float, stock: int) -> StoreProduct:
        try:
            store = self._stores.get(store_id)
        except KeyError as exc:
            raise KeyError(store_id) from exc
        if store.status != "active":
            raise ProductError("STORE_INACTIVE", f"store {store_id} is inactive")
        product_id = f"PROD-{uuid.uuid4().hex[:8].upper()}"
        self._conn.execute(
            """
            INSERT INTO store_product (product_id, store_id, name, price, stock)
            VALUES (?, ?, ?, ?, ?)
            """,
            (product_id, store_id, name, price, stock),
        )
        self._conn.commit()
        return self.get(product_id)

    def get(self, product_id: str) -> StoreProduct:
        row = self._conn.execute(
            """
            SELECT product_id, store_id, name, price, stock
            FROM store_product WHERE product_id = ?
            """,
            (product_id,),
        ).fetchone()
        if row is None:
            raise KeyError(product_id)
        return StoreProduct(
            row["product_id"], row["store_id"], row["name"], row["price"], row["stock"]
        )

    def list_by_store(self, store_id: str) -> list[StoreProduct]:
        self._stores.get(store_id)
        rows = self._conn.execute(
            """
            SELECT product_id, store_id, name, price, stock
            FROM store_product WHERE store_id = ? ORDER BY name
            """,
            (store_id,),
        ).fetchall()
        return [
            StoreProduct(r["product_id"], r["store_id"], r["name"], r["price"], r["stock"])
            for r in rows
        ]
