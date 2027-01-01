/**
 * Respaldos, exportación CSV y mantenimiento periódico de D1.
 */
import { isoUtc } from "./utils.js";

const BACKUP_TABLES = [
  ["settings", "SELECT key, value FROM settings WHERE key NOT IN ('waha_api_key') ORDER BY key"],
  ["services", "SELECT * FROM services ORDER BY sort_order ASC"],
  ["barbers", "SELECT * FROM barbers ORDER BY sort_order ASC"],
  ["bookings", "SELECT * FROM bookings ORDER BY booking_date DESC, booking_time ASC"],
  ["barberPayments", "SELECT * FROM barber_payments ORDER BY paid_at DESC"],
  ["clients", "SELECT * FROM clients ORDER BY id ASC"],
  ["timeOff", "SELECT * FROM time_off ORDER BY start_date ASC"],
  ["reminders", "SELECT * FROM reminders ORDER BY due_at ASC"],
  ["customReminders", "SELECT * FROM custom_reminders ORDER BY due_at ASC"],
  ["notificationLogs", "SELECT * FROM notification_logs ORDER BY id DESC LIMIT 5000"],
  ["media", "SELECT id, content_type, data, version, updated_at FROM media ORDER BY id ASC"]
];

export async function buildBackup(env) {
  const backup = {
    meta: {
      app: "BarberKing",
      version: 1,
      generatedAt: isoUtc(new Date())
    }
  };
  for (const [key, sql] of BACKUP_TABLES) {
    const res = await env.DB.prepare(sql).all();
    backup[key] = res.results || [];
  }
  return backup;
}

export async function createSnapshot(env, kind = "auto") {
  const backup = await buildBackup(env);
  const payload = JSON.stringify(backup);
  await env.DB.prepare("INSERT INTO backups (kind, size_bytes, payload) VALUES (?, ?, ?)")
    .bind(kind, payload.length, payload).run();
  await env.DB.prepare(
    "DELETE FROM backups WHERE id NOT IN (SELECT id FROM backups ORDER BY id DESC LIMIT 8)"
  ).run();
  const stamp = isoUtc(new Date());
  const today = stamp.slice(0, 10);
  const stmts = [
    env.DB.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES ('last_backup_at', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).bind(stamp)
  ];
  if (kind === "auto") {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('last_auto_backup', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(today)
    );
  }
  await env.DB.batch(stmts);
  return { createdAt: stamp, sizeBytes: payload.length, backup };
}

function csvEscape(value) {
  const s = String(value ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export async function bookingsCsv(env) {
  const res = await env.DB.prepare(
    `SELECT code, booking_date, booking_time, duration, status, client_name, client_phone, client_email,
            service_name, barber_name, price, notes, created_at
     FROM bookings ORDER BY booking_date DESC, booking_time ASC LIMIT 5000`
  ).all();
  const header = [
    "Codigo", "Fecha", "Hora", "Duracion_min", "Estado", "Cliente", "Telefono", "Correo",
    "Servicio", "Barbero", "Precio", "Notas", "Creada"
  ];
  const lines = [header.map(csvEscape).join(",")];
  for (const r of res.results || []) {
    lines.push([
      r.code, r.booking_date, r.booking_time, r.duration, r.status,
      r.client_name, r.client_phone, r.client_email, r.service_name, r.barber_name,
      r.price, r.notes || "", r.created_at
    ].map(csvEscape).join(","));
  }
  return "\uFEFF" + lines.join("\r\n");
}

/**
 * Limpieza diaria de datos viejos + respaldo automático cada ~7 días.
 * Se ejecuta desde el cron; es idempotente dentro del mismo día UTC.
 */
export async function runMaintenance(env, now = new Date()) {
  const nowMs = now.getTime();
  const today = isoUtc(now).slice(0, 10);
  const summary = { ran: false, deleted: {}, backup: false };
  try {
    const settingsRes = await env.DB.prepare(
      "SELECT key, value FROM settings WHERE key IN ('last_maintenance_date', 'last_auto_backup')"
    ).all();
    const settings = {};
    for (const row of settingsRes.results || []) settings[row.key] = row.value;
    if (settings.last_maintenance_date === today) return summary;

    summary.ran = true;
    const cutoffs = {
      notificationLogs: isoUtc(new Date(nowMs - 90 * 86400000)).replace("T", " ").slice(0, 19),
      reminders: isoUtc(new Date(nowMs - 30 * 86400000)).replace("T", " ").slice(0, 19),
      customReminders: isoUtc(new Date(nowMs - 60 * 86400000)).replace("T", " ").slice(0, 19)
    };
    const stmts = [
      env.DB.prepare("DELETE FROM notification_logs WHERE created_at < ?").bind(cutoffs.notificationLogs),
      env.DB.prepare("DELETE FROM reminders WHERE status IN ('sent', 'cancelled', 'failed') AND COALESCE(sent_at, created_at) < ?").bind(cutoffs.reminders),
      env.DB.prepare("DELETE FROM custom_reminders WHERE status IN ('sent', 'cancelled') AND COALESCE(sent_at, created_at) < ?").bind(cutoffs.customReminders),
      env.DB.prepare("DELETE FROM rate_limit_events WHERE created_at < ?").bind(nowMs - 2 * 86400000),
      env.DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('last_maintenance_date', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(today)
    ];
    await env.DB.batch(stmts);
  } catch (err) {
    console.error("Error en mantenimiento diario:", err);
    return summary;
  }

  // Respaldo automático semanal (cada 7 días) si la tabla está disponible.
  try {
    const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'last_auto_backup'").first();
    const last = row?.value || "";
    const sevenDaysAgo = isoUtc(new Date(nowMs - 7 * 86400000)).slice(0, 10);
    if (!last || last <= sevenDaysAgo) {
      await createSnapshot(env, "auto");
      summary.backup = true;
    }
  } catch (err) {
    console.error("No se pudo crear el respaldo automático:", err);
  }
  return summary;
}
