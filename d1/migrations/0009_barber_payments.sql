-- ============================================================
--  0009 · Control de pagos a barberos
--  Registro de pagos/comisiones por período para llevar la nómina.
-- ============================================================

CREATE TABLE IF NOT EXISTS barber_payments (
  id TEXT PRIMARY KEY,
  barber_id TEXT NOT NULL,
  barber_name TEXT NOT NULL,
  period_from TEXT NOT NULL,
  period_to TEXT NOT NULL,
  haircuts INTEGER NOT NULL DEFAULT 0,
  gross_amount REAL NOT NULL DEFAULT 0,
  commission_pct REAL NOT NULL DEFAULT 50,
  amount_paid REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  paid_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_barber_payments_paid_at
  ON barber_payments (paid_at DESC);
