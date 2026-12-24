-- ============================================================
--  BARBERKING — MIGRACIÓN 0002: RECORDATORIOS AUTOMÁTICOS
-- ============================================================
--  Aplicar una sola vez sobre la base existente:
--    wrangler d1 execute barberking-db --remote --file=d1/migrations/0002_reminders.sql
-- ============================================================

-- Recordatorios automáticos (cron del Worker): cita a la hora y próximo corte
CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('appointment', 'haircut')),
  due_at TEXT NOT NULL,              -- Fecha/hora UTC ISO (YYYY-MM-DDTHH:MM:SSZ)
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'ready', 'sent', 'failed', 'cancelled')),
  channel TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (booking_id, type),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reminders_status_due
  ON reminders (status, due_at);

CREATE INDEX IF NOT EXISTS idx_reminders_booking
  ON reminders (booking_id);

-- Valores por defecto de los ajustes de recordatorios (no sobreescribe los existentes)
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('reminder_appointment_enabled', '1'),
  ('reminder_lead_minutes', '0'),
  ('reminder_haircut_enabled', '1'),
  ('reminder_haircut_days', '21'),
  ('reminder_haircut_hour', '10'),
  ('timezone_offset_minutes', '-240');
