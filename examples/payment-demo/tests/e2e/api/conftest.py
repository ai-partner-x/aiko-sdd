import pytest
from httpx import ASGITransport, AsyncClient

from payment_service.app import create_app

AUTH = {"Authorization": "Bearer demo-api-key"}


@pytest.fixture
async def client():
    app = create_app(":memory:")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
