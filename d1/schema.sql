-- ============================================================
--  BARBERKING — ESQUEMA DE BASE DE DATOS CLOUDFLARE D1 (SQLite)
-- ============================================================
--  Ejecutar con:
--    wrangler d1 execute barberking-db --remote --file=d1/schema.sql
--    wrangler d1 execute barberking-db --local  --file=d1/schema.sql

PRAGMA foreign_keys = ON;

-- Configuración general de la barbería (clave / valor)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Catálogo de servicios
CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  duration INTEGER NOT NULL CHECK (duration > 0),
  image TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Equipo de maestros / barberos
CREATE TABLE IF NOT EXISTS barbers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  experience TEXT NOT NULL DEFAULT '',
  rating TEXT NOT NULL DEFAULT '5.0',
  reviews INTEGER NOT NULL DEFAULT 0,
  image TEXT NOT NULL DEFAULT '',
  specialties_json TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Reservas / citas agendadas
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  service_id TEXT NOT NULL,
  service_name TEXT NOT NULL,
  duration INTEGER NOT NULL CHECK (duration > 0),
  price REAL NOT NULL CHECK (price >= 0),
  barber_id TEXT NOT NULL,
  barber_name TEXT NOT NULL,
  booking_date TEXT NOT NULL,        -- Formato YYYY-MM-DD
  booking_time TEXT NOT NULL,        -- Formato HH:MM (24h)
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,        -- Solo dígitos con código de país
  client_email TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmada'
    CHECK (status IN ('confirmada', 'completada', 'cancelada')),
  notifications_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Historial de alertas (WhatsApp y Correo) por reserva
CREATE TABLE IF NOT EXISTS notification_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp_owner', 'whatsapp_client', 'email_owner', 'email_client')),
  recipient TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ready', 'sent', 'simulated', 'error')),
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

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

-- Índices para consultas rápidas de disponibilidad y panel admin
CREATE INDEX IF NOT EXISTS idx_bookings_date_barber_status
  ON bookings (booking_date, barber_id, status);

-- Pagos registrados a barberos (control de nómina / comisiones)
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

-- Recordatorios personalizados por cliente (1, 2, 3 semanas o fecha exacta)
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

CREATE INDEX IF NOT EXISTS idx_bookings_status_created
  ON bookings (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_code
  ON bookings (code);

CREATE INDEX IF NOT EXISTS idx_notifications_booking
  ON notification_logs (booking_id);

CREATE INDEX IF NOT EXISTS idx_reminders_status_due
  ON reminders (status, due_at);

CREATE INDEX IF NOT EXISTS idx_reminders_booking
  ON reminders (booking_id);

CREATE INDEX IF NOT EXISTS idx_notification_logs_created
  ON notification_logs (created_at);

CREATE INDEX IF NOT EXISTS idx_bookings_phone
  ON bookings (client_phone);

CREATE INDEX IF NOT EXISTS idx_bookings_date
  ON bookings (booking_date);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_unique_active_slot
  ON bookings (barber_id, booking_date, booking_time)
  WHERE status != 'cancelada';

-- Control de migraciones aplicadas
CREATE TABLE IF NOT EXISTS schema_migrations (
  name TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Medios (fotos de barberos) fuera de settings
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL DEFAULT 'image/webp',
  data TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Clientes (CRM): id = teléfono solo dígitos con código de país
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

-- Bloqueos de agenda / vacaciones (barber_id = '*' aplica a todo el equipo)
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

-- Copias de seguridad automáticas (JSON) dentro de D1
CREATE TABLE IF NOT EXISTS backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  kind TEXT NOT NULL DEFAULT 'auto',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  payload TEXT NOT NULL
);

-- Eventos de rate limiting / intentos de PIN fallidos
CREATE TABLE IF NOT EXISTS rate_limit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_bucket
  ON rate_limit_events (bucket, created_at);
