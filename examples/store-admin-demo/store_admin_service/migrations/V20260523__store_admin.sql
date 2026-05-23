-- store-admin demo schema
CREATE TABLE IF NOT EXISTS store (
  store_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS store_product (
  product_id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price REAL NOT NULL,
  stock INTEGER NOT NULL,
  FOREIGN KEY (store_id) REFERENCES store(store_id)
);

INSERT OR IGNORE INTO store (store_id, name, address, status)
VALUES ('STORE-SEED', '演示旗舰店', '上海市浦东新区', 'active');
