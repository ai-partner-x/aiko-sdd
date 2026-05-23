import pytest

from store_admin_service.app import create_app

AUTH = {"Authorization": "Bearer demo-api-key"}


@pytest.fixture
def client():
    from httpx import ASGITransport, AsyncClient

    app = create_app(":memory:")
    transport = ASGITransport(app=app)
    return AsyncClient(transport=transport, base_url="http://test")


@pytest.mark.asyncio
async def test_inactive_blocks_product(client):
    """TC-SA-API-E2E-002 / ACC-SA-FLOW-002"""
    r = await client.post(
        "/api/stores",
        json={"name": "停业店", "address": "测试路 1 号"},
        headers=AUTH,
    )
    store_id = r.json()["storeId"]
    await client.patch(
        f"/api/stores/{store_id}/status",
        json={"status": "inactive"},
        headers=AUTH,
    )
    r2 = await client.post(
        f"/api/stores/{store_id}/products",
        json={"name": "不应上架", "price": 1.0, "stock": 1},
        headers=AUTH,
    )
    assert r2.status_code == 403
    assert r2.json()["detail"]["code"] == "STORE_INACTIVE"
