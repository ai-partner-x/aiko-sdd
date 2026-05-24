import pytest

from shop_checkout_service.app import create_app


@pytest.fixture
def app():
    return create_app(":memory:")


@pytest.fixture
def client(app):
    from httpx import ASGITransport, AsyncClient

    transport = ASGITransport(app=app)
    return AsyncClient(transport=transport, base_url="http://test")
