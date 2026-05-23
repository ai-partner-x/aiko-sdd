from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from payment_service.db import connect
from payment_service.order_service import OrderService
from payment_service.payment_repository import PaymentError, PaymentRepository
from payment_service.signature import sign_callback, verify_callback_signature

WEB_DIR = Path(__file__).resolve().parent.parent / "web"
API_KEY = "demo-api-key"


class CreatePaymentRequest(BaseModel):
    orderId: str
    amount: float
    payerId: str


class CreateOrderRequest(BaseModel):
    orderId: str
    amount: float = Field(gt=0)
    payerId: str


class CallbackRequest(BaseModel):
    paymentId: str
    channelTxnId: str
    signature: str


def create_app(db_path: str = ":memory:") -> FastAPI:
    conn = connect(db_path)
    payments = PaymentRepository(conn)
    orders = OrderService()

    app = FastAPI(title="payment-demo")
    app.state.conn = conn
    app.state.payments = payments
    app.state.orders = orders

    def require_auth(authorization: str | None) -> None:
        if authorization != f"Bearer {API_KEY}":
            raise HTTPException(status_code=401, detail="unauthorized")

    @app.post("/api/orders", status_code=201)
    def create_order(body: CreateOrderRequest, authorization: str | None = Header(default=None)) -> dict:
        require_auth(authorization)
        order = orders.create(body.orderId, body.amount, body.payerId)
        return order.to_dict()

    @app.get("/api/orders/{order_id}")
    def get_order(order_id: str, authorization: str | None = Header(default=None)) -> dict:
        require_auth(authorization)
        try:
            return orders.get(order_id).to_dict()
        except KeyError as exc:
            raise HTTPException(status_code=404, detail="order not found") from exc

    @app.post("/api/payments", status_code=201)
    def create_payment(body: CreatePaymentRequest, authorization: str | None = Header(default=None)) -> dict:
        require_auth(authorization)
        try:
            payment = payments.create(body.orderId, body.amount, body.payerId)
        except PaymentError as exc:
            raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

        try:
            orders.link_payment(body.orderId, payment.payment_id)
        except KeyError:
            pass
        return payment.to_dict()

    @app.get("/api/payments/{payment_id}")
    def get_payment(payment_id: str, authorization: str | None = Header(default=None)) -> dict:
        require_auth(authorization)
        try:
            return payments.get(payment_id).to_dict()
        except PaymentError as exc:
            raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    @app.post("/api/payments/callback")
    def payment_callback(body: CallbackRequest) -> dict:
        if not verify_callback_signature(body.paymentId, body.channelTxnId, body.signature):
            raise HTTPException(status_code=400, detail={"code": "INVALID_SIGNATURE", "message": "bad signature"})

        try:
            payment = payments.mark_paid(body.paymentId, body.channelTxnId)
        except PaymentError as exc:
            raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

        try:
            orders.sync_payment_status(payment.order_id, payment.status)
        except KeyError:
            pass
        return payment.to_dict()

    @app.post("/api/test/simulate-callback/{payment_id}")
    def simulate_callback(payment_id: str) -> dict:
        """Test hook for browser E2E: inject channel success callback."""
        channel_txn_id = f"CH-{payment_id[-8:]}"
        signature = sign_callback(payment_id, channel_txn_id)
        body = CallbackRequest(paymentId=payment_id, channelTxnId=channel_txn_id, signature=signature)
        return payment_callback(body)

    @app.get("/checkout")
    def checkout_page() -> FileResponse:
        return FileResponse(WEB_DIR / "checkout.html")

    @app.get("/payment/pending")
    def pending_page() -> FileResponse:
        return FileResponse(WEB_DIR / "pending.html")

    @app.get("/payment/success")
    def success_page() -> FileResponse:
        return FileResponse(WEB_DIR / "success.html")

    @app.get("/order/{order_id}")
    def order_detail_page(order_id: str) -> FileResponse:
        return FileResponse(WEB_DIR / "order-detail.html")

    if WEB_DIR.exists():
        app.mount("/static", StaticFiles(directory=WEB_DIR), name="static")

    @app.exception_handler(PaymentError)
    async def payment_error_handler(_: Request, exc: PaymentError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"code": exc.code, "message": exc.message},
        )

    return app
