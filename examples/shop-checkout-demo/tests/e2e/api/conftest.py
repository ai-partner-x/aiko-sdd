import pytest

from shop_checkout_service.app import create_app


@pytest.fixture
def client():
    from httpx import ASGITransport, AsyncClient

    app = create_app(":memory:")
    transport = ASGITransport(app=app)
    return AsyncClient(transport=transport, base_url="http://test")
