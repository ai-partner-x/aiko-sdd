-- Create payment_order table (Flyway-style V20260523__payment_order.sql)

CREATE TABLE IF NOT EXISTS payment_order (
    payment_id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    payer_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
    channel_txn_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payment_order_order_id ON payment_order (order_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_order_channel_txn
    ON payment_order (channel_txn_id)
    WHERE channel_txn_id IS NOT NULL;
