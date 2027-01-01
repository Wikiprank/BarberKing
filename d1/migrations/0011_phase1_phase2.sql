-- ============================================================
--  0011 — FASE 1 y FASE 2: integridad, medios, agenda y clientes
--  · Control de migraciones
--  · Medios (fotos de barberos) fuera de settings
--  · Clientes (CRM)
--  · Bloqueos de agenda / vacaciones (time_off)
--  · Respaldo automático (backups)
--  · Rate limiting (rate_limit_events)
--  · Índice único de horarios activos (evita dobles reservas)
-- ============================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  name TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Medios guardados como base64 (fallback cuando R2 no está disponible).
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL DEFAULT 'image/webp',
  data TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Clientes (CRM): id = teléfono solo dígitos con código de país.
CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  birthday TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_clients_name ON clients (name);
CREATE INDEX IF NOT EXISTS idx_clients_email ON clients (email);

-- Bloqueos de agenda y vacaciones.
-- barber_id = '*' aplica a todo el equipo.
CREATE TABLE IF NOT EXISTS time_off (
  id TEXT PRIMARY KEY,
  barber_id TEXT NOT NULL DEFAULT '*',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT NOT NULL DEFAULT '',
  end_time TEXT NOT NULL DEFAULT '',
  all_day INTEGER NOT NULL DEFAULT 1,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_time_off_range ON time_off (start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_time_off_barber ON time_off (barber_id);

-- Copias de seguridad automáticas (JSON) guardadas dentro de D1.
CREATE TABLE IF NOT EXISTS backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  kind TEXT NOT NULL DEFAULT 'auto',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  payload TEXT NOT NULL
);

-- Eventos para limitar spam y fuerza bruta (timestamps en milisegundos).
CREATE TABLE IF NOT EXISTS rate_limit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_bucket ON rate_limit_events (bucket, created_at);

-- Índices de retención / limpieza.
CREATE INDEX IF NOT EXISTS idx_notification_logs_created ON notification_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_phone ON bookings (client_phone);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings (booking_date);

-- Evita que dos citas activas ocupen exactamente el mismo barbero/fecha/hora.
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_unique_active_slot
  ON bookings (barber_id, booking_date, booking_time)
  WHERE status != 'cancelada';

-- Migrar fotos de barberos guardadas en settings (base64) a la tabla media.
INSERT OR REPLACE INTO media (id, content_type, data, version, updated_at)
SELECT
  'barber:' || substr(key, 14),
  CASE
    WHEN value LIKE 'data:image/png%' THEN 'image/png'
    WHEN value LIKE 'data:image/jpeg%' THEN 'image/jpeg'
    ELSE 'image/webp'
  END,
  substr(value, instr(value, ',') + 1),
  strftime('%s', 'now'),
  datetime('now')
FROM settings
WHERE key LIKE 'barber_image_%' AND value LIKE 'data:image/%';

UPDATE barbers
SET image = '/media/barber/' || id || '?v=' || strftime('%s', 'now')
WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'barber_image_' || barbers.id);

DELETE FROM settings WHERE key LIKE 'barber_image_%';

-- Semilla de clientes desde las citas existentes.
INSERT OR IGNORE INTO clients (id, name, email)
SELECT client_phone, MAX(client_name), MAX(client_email)
FROM bookings
WHERE client_phone != ''
GROUP BY client_phone;
