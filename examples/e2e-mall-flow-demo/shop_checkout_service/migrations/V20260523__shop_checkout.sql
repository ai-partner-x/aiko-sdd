CREATE TABLE IF NOT EXISTS product (
  product_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price REAL NOT NULL CHECK (price > 0),
  status TEXT NOT NULL DEFAULT 'active'
);

INSERT OR IGNORE INTO product (product_id, name, price) VALUES
  ('PROD-001', '无线鼠标', 99.5),
  ('PROD-002', '机械键盘', 299.0);

CREATE TABLE IF NOT EXISTS shop_order (
  order_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  payer_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_order (
  payment_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  amount REAL NOT NULL,
  payer_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  channel_txn_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payment_order_order_id ON payment_order(order_id);
