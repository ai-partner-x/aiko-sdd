from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from store_admin_service.db import connect
from store_admin_service.product_repository import ProductError, ProductRepository
from store_admin_service.store_repository import StoreRepository

WEB_DIR = Path(__file__).resolve().parent.parent / "web"
API_KEY = "demo-api-key"


class CreateStoreRequest(BaseModel):
    name: str = Field(min_length=1)
    address: str = Field(min_length=1)


class UpdateStoreStatusRequest(BaseModel):
    status: str


class CreateProductRequest(BaseModel):
    name: str = Field(min_length=1)
    price: float = Field(gt=0)
    stock: int = Field(ge=0)


def create_app(db_path: str = ":memory:") -> FastAPI:
    conn = connect(db_path)
    stores = StoreRepository(conn)
    products = ProductRepository(conn, stores)

    app = FastAPI(title="store-admin-demo")
    app.state.conn = conn
    app.state.stores = stores
    app.state.products = products

    def require_auth(authorization: str | None) -> None:
        if authorization != f"Bearer {API_KEY}":
            raise HTTPException(status_code=401, detail="unauthorized")

    @app.get("/api/stores")
    def list_stores(authorization: str | None = Header(default=None)) -> dict:
        require_auth(authorization)
        return {"items": [s.to_dict() for s in stores.list_all()]}

    @app.post("/api/stores", status_code=201)
    def create_store(
        body: CreateStoreRequest,
        authorization: str | None = Header(default=None),
    ) -> dict:
        require_auth(authorization)
        return stores.create(body.name, body.address).to_dict()

    @app.get("/api/stores/{store_id}")
    def get_store(store_id: str, authorization: str | None = Header(default=None)) -> dict:
        require_auth(authorization)
        try:
            return stores.get(store_id).to_dict()
        except KeyError as exc:
            raise HTTPException(
                status_code=404,
                detail={"code": "STORE_NOT_FOUND", "message": f"store {store_id} not found"},
            ) from exc

    @app.patch("/api/stores/{store_id}/status")
    def update_store_status(
        store_id: str,
        body: UpdateStoreStatusRequest,
        authorization: str | None = Header(default=None),
    ) -> dict:
        require_auth(authorization)
        try:
            return stores.set_status(store_id, body.status).to_dict()
        except KeyError as exc:
            raise HTTPException(
                status_code=404,
                detail={"code": "STORE_NOT_FOUND", "message": f"store {store_id} not found"},
            ) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail={"code": "INVALID_STATUS"}) from exc

    @app.get("/api/stores/{store_id}/products")
    def list_products(store_id: str, authorization: str | None = Header(default=None)) -> dict:
        require_auth(authorization)
        try:
            items = [p.to_dict() for p in products.list_by_store(store_id)]
            return {"items": items}
        except KeyError as exc:
            raise HTTPException(
                status_code=404,
                detail={"code": "STORE_NOT_FOUND", "message": f"store {store_id} not found"},
            ) from exc

    @app.post("/api/stores/{store_id}/products", status_code=201)
    def create_product(
        store_id: str,
        body: CreateProductRequest,
        authorization: str | None = Header(default=None),
    ) -> dict:
        require_auth(authorization)
        try:
            return products.create(store_id, body.name, body.price, body.stock).to_dict()
        except KeyError as exc:
            raise HTTPException(
                status_code=404,
                detail={"code": "STORE_NOT_FOUND", "message": f"store {store_id} not found"},
            ) from exc
        except ProductError as exc:
            raise HTTPException(
                status_code=403,
                detail={"code": exc.code, "message": str(exc)},
            ) from exc

    @app.get("/admin")
    def admin_page() -> FileResponse:
        return FileResponse(WEB_DIR / "index.html")

    app.mount("/static", StaticFiles(directory=WEB_DIR), name="static")
    return app


app = create_app()
