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
async def test_create_store_and_product(client):
    """TC-SA-API-E2E-001 / ACC-SA-FLOW-001"""
    r = await client.post(
        "/api/stores",
        json={"name": "浦东店", "address": "上海市浦东新区"},
        headers=AUTH,
    )
    assert r.status_code == 201
    store_id = r.json()["storeId"]

    r2 = await client.post(
        f"/api/stores/{store_id}/products",
        json={"name": "环保袋", "price": 12.5, "stock": 100},
        headers=AUTH,
    )
    assert r2.status_code == 201

    r3 = await client.get(f"/api/stores/{store_id}/products", headers=AUTH)
    assert r3.status_code == 200
    names = [i["name"] for i in r3.json()["items"]]
    assert "环保袋" in names
