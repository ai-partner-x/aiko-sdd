from __future__ import annotations

import hashlib
import hmac

CALLBACK_SECRET = "payment-demo-callback-secret"


def sign_callback(payment_id: str, channel_txn_id: str, secret: str = CALLBACK_SECRET) -> str:
    payload = f"{payment_id}:{channel_txn_id}"
    return hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()


def verify_callback_signature(
    payment_id: str,
    channel_txn_id: str,
    signature: str,
    secret: str = CALLBACK_SECRET,
) -> bool:
    expected = sign_callback(payment_id, channel_txn_id, secret)
    return hmac.compare_digest(expected, signature)
