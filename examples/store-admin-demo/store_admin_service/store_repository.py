from __future__ import annotations

import sqlite3
import uuid
from dataclasses import dataclass


@dataclass
class Store:
    store_id: str
    name: str
    address: str
    status: str

    def to_dict(self) -> dict:
        return {
            "storeId": self.store_id,
            "name": self.name,
            "address": self.address,
            "status": self.status,
        }


class StoreRepository:
    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn

    def create(self, name: str, address: str) -> Store:
        store_id = f"STORE-{uuid.uuid4().hex[:8].upper()}"
        self._conn.execute(
            "INSERT INTO store (store_id, name, address, status) VALUES (?, ?, ?, 'active')",
            (store_id, name, address),
        )
        self._conn.commit()
        return self.get(store_id)

    def get(self, store_id: str) -> Store:
        row = self._conn.execute(
            "SELECT store_id, name, address, status FROM store WHERE store_id = ?",
            (store_id,),
        ).fetchone()
        if row is None:
            raise KeyError(store_id)
        return Store(row["store_id"], row["name"], row["address"], row["status"])

    def list_all(self) -> list[Store]:
        rows = self._conn.execute(
            "SELECT store_id, name, address, status FROM store ORDER BY name"
        ).fetchall()
        return [Store(r["store_id"], r["name"], r["address"], r["status"]) for r in rows]

    def set_status(self, store_id: str, status: str) -> Store:
        if status not in ("active", "inactive"):
            raise ValueError("invalid status")
        cur = self._conn.execute(
            "UPDATE store SET status = ? WHERE store_id = ?",
            (status, store_id),
        )
        if cur.rowcount == 0:
            raise KeyError(store_id)
        self._conn.commit()
        return self.get(store_id)
