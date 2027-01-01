-- ============================================================
--  0010 · Recordatorios personalizados por cliente
--  Permite programar avisos individuales (1, 2, 3 semanas o fecha exacta).
-- ============================================================

CREATE TABLE IF NOT EXISTS custom_reminders (
  id TEXT PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  message TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
  channel TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_custom_reminders_due
  ON custom_reminders (status, due_at);
