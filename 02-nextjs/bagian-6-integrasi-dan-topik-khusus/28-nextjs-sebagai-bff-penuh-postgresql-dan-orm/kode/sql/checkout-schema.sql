-- File: sql/checkout-schema.sql
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  price_idr INTEGER NOT NULL CHECK (price_idr > 0),
  stock_qty INTEGER NOT NULL CHECK (stock_qty >= 0)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  request_fingerprint TEXT NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_idr INTEGER NOT NULL CHECK (total_idr > 0),
  qris_payload TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO products (id, price_idr, stock_qty) VALUES
  ('nm-01', 85000, 10),
  ('nm-02', 420000, 4)
ON CONFLICT (id) DO NOTHING;
