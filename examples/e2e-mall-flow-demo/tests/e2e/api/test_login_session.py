"""PD E2E — TC-EMF-API-E2E-001 / ACC-EMF-LOGIN-SUCCESS.

会话/认证门禁端到端：合法 token 可访问受保护接口，非法/缺失 token 被拒。
demo 沿用 bearer-token (API_KEY) 作为会话凭证的最小实现。
"""

import pytest

from shop_checkout_service.app import API_KEY

AUTH = {"Authorization": f"Bearer {API_KEY}"}
BAD_AUTH = {"Authorization": "Bearer mallory-bad-token"}


@pytest.mark.asyncio
async def test_login_session_flow(client):
    # 合法 token → 受保护接口可访问 (GET /api/products 视作 GET /api/me 之后的会话验证)
    me_resp = await client.get("/api/products", headers=AUTH)
    assert me_resp.status_code == 200
    assert "items" in me_resp.json()

    # 非法 token → 401
    bad_resp = await client.get("/api/products", headers=BAD_AUTH)
    assert bad_resp.status_code == 401

    # 未携带 token → 401
    no_token = await client.get("/api/products")
    assert no_token.status_code == 401

    no_token_post = await client.post(
        "/api/orders",
        json={"productId": "PROD-001", "payerId": "USER-01"},
    )
    assert no_token_post.status_code == 401
