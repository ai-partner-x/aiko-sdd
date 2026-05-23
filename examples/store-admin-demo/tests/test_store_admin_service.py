"""Capability tests — store-admin dev spec."""

import pytest

from store_admin_service.db import connect
from store_admin_service.product_repository import ProductError, ProductRepository
from store_admin_service.store_repository import StoreRepository


@pytest.fixture
def repos():
    conn = connect(":memory:")
    stores = StoreRepository(conn)
    return {
        "stores": stores,
        "products": ProductRepository(conn, stores),
    }


class TestUnknownStoreProduct:
    def test_add_product_unknown_store(self, repos):
        with pytest.raises(KeyError):
            repos["products"].create("STORE-404", "x", 1.0, 1)


class TestInactiveStoreBlocksProduct:
    def test_inactive_store_blocks_product(self, repos):
        store = repos["stores"].create("测试店", "地址")
        repos["stores"].set_status(store.store_id, "inactive")
        with pytest.raises(ProductError) as exc:
            repos["products"].create(store.store_id, "商品", 9.9, 10)
        assert exc.value.code == "STORE_INACTIVE"
