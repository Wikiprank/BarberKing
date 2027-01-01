/**
 * Utilidades compartidas del Worker (CORS, respuestas JSON, fechas, ajustes y auth).
 */

export const PUBLIC_SETTING_KEYS = new Set([
  "brand_name", "tagline", "address", "city", "map_lat", "map_lng", "hours_label", "currency", "currency_code",
  "owner_name", "owner_whatsapp", "owner_email", "open_hour", "close_hour",
  "slot_interval_minutes", "closed_days_json"
]);

export const REMINDER_DEFAULT_SETTINGS = {
  reminder_appointment_enabled: "1",
  reminder_lead_minutes: "0",
  reminder_haircut_enabled: "1",
  reminder_haircut_days: "21",
  reminder_haircut_hour: "10",
  timezone_offset_minutes: "-240"
};

const ES_WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const ES_MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGINS || "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-admin-pin",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate"
  };
}

export function json(data, status, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(env)
  });
}

export function cleanDigits(v) {
  return String(v || "").replace(/\D+/g, "");
}

export function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

export function isAdmin(request, env) {
  const expected = String(env.ADMIN_PIN || "");
  if (!expected) return false;
  const provided = String(request.headers.get("x-admin-pin") || "");
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export function getClientIp(request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown"
  );
}

export async function sha256Hex(value) {
  const data = new TextEncoder().encode(String(value || ""));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function countRateLimit(env, bucket, windowMs, now = Date.now()) {
  try {
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM rate_limit_events WHERE bucket = ? AND created_at >= ?"
    ).bind(bucket, now - windowMs).first();
    return Number(row?.n || 0);
  } catch (_) {
    return 0;
  }
}

export async function recordRateLimit(env, bucket, now = Date.now()) {
  try {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM rate_limit_events WHERE bucket = ? AND created_at < ?")
        .bind(bucket, now - 2 * 86400000),
      env.DB.prepare("INSERT INTO rate_limit_events (bucket, created_at) VALUES (?, ?)")
        .bind(bucket, now)
    ]);
  } catch (err) {
    console.error("No se pudo registrar rate limit:", err);
  }
}

/** Devuelve true si la acción está permitida (y registra el intento). */
export async function checkRateLimit(env, bucket, limit, windowMs, now = Date.now()) {
  const used = await countRateLimit(env, bucket, windowMs, now);
  if (used >= limit) return { allowed: false, retryAfterSec: Math.ceil(windowMs / 1000) };
  await recordRateLimit(env, bucket, now);
  return { allowed: true, retryAfterSec: 0 };
}

export function isValidDateStr(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const [y, m, d] = String(value).split("-").map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidTimeStr(value) {
  if (!/^\d{2}:\d{2}$/.test(String(value || ""))) return false;
  const [h, m] = String(value).split(":").map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function shopNowParts(settings, nowMs = Date.now()) {
  const offset = shopOffsetMinutes(settings || {});
  const dt = new Date(nowMs + offset * 60000);
  const pad = (n) => String(n).padStart(2, "0");
  return {
    date: `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`,
    minutes: dt.getUTCHours() * 60 + dt.getUTCMinutes(),
    weekday: dt.getUTCDay()
  };
}

export function weekdayOfDateStr(dateStr) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function parseClosedDays(settings) {
  try {
    const arr = JSON.parse(String(settings?.closed_days_json || "[]"));
    return Array.isArray(arr) ? arr.map(Number).filter((n) => Number.isFinite(n)) : [];
  } catch (_) {
    return [];
  }
}

/**
 * Construye la etiqueta pública del horario ("Mar – Dom · 10:00 AM – 9:00 PM")
 * a partir de los datos reales del panel: días cerrados y horas de atención.
 * Así la página siempre muestra lo que el admin configuró.
 */
export function buildHoursLabel(openHour, closeHour, closedDays) {
  const dayNamesShort = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const closed = new Set((Array.isArray(closedDays) ? closedDays : []).map(Number));
  const openDays = [];
  for (let i = 0; i < 7; i++) {
    if (!closed.has(i)) openDays.push(i);
  }
  if (!openDays.length) return "Cerrado";
  const fmt12 = (h) => {
    const hh = ((Math.round(Number(h) || 0) % 24) + 24) % 24;
    return `${hh % 12 || 12}:00 ${hh >= 12 ? "PM" : "AM"}`;
  };
  const hoursText = `${fmt12(openHour)} – ${fmt12(closeHour)}`;
  if (openDays.length === 7) return `Todos los días · ${hoursText}`;
  const rank = (d) => (d === 0 ? 7 : d);
  const sorted = [...openDays].sort((a, b) => rank(a) - rank(b));
  const isContiguous = sorted.every((d, i) => i === 0 || rank(d) === rank(sorted[i - 1]) + 1);
  const daysText = sorted.length === 1
    ? dayNamesShort[sorted[0]]
    : isContiguous
      ? `${dayNamesShort[sorted[0]]} – ${dayNamesShort[sorted[sorted.length - 1]]}`
      : sorted.map((d) => dayNamesShort[d]).join(", ");
  return `${daysText} · ${hoursText}`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function isoUtc(date) {
  return date.toISOString().slice(0, 19) + "Z";
}

export function parseSettingBool(map, key) {
  const v = String(map[key] ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

export function parseSettingNumber(map, key, fallback) {
  const n = Number(map[key]);
  return Number.isFinite(n) ? n : fallback;
}

export function shopOffsetMinutes(settings) {
  return Math.max(-720, Math.min(840, Math.round(parseSettingNumber(settings, "timezone_offset_minutes", -240))));
}

// Fecha/hora local de la barbería (YYYY-MM-DD, HH:MM) -> ISO UTC (YYYY-MM-DDTHH:MM:SSZ)
export function localToUtcIso(dateStr, timeStr, offsetMinutes) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const [hh, mm] = String(timeStr || "00:00").split(":").map(Number);
  const utcMs = Date.UTC(y || 1970, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0) - offsetMinutes * 60000;
  return isoUtc(new Date(utcMs));
}

export function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const dt = new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + Math.round(Number(days) || 0));
  return dt.toISOString().slice(0, 10);
}

export function formatDateEsLong(dateStr) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  if (!y || !m || !d) return String(dateStr || "");
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return `${ES_WEEKDAYS[dt.getUTCDay()]} ${d} de ${ES_MONTHS[m - 1]}`;
}

export function formatDateEsFull(dateStr) {
  const [y] = String(dateStr || "").split("-").map(Number);
  const long = formatDateEsLong(dateStr);
  return y ? `${long} de ${y}` : long;
}

export function formatTime12(hhmm) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return `${(h || 0) % 12 || 12}:${pad2(m || 0)} ${(h || 0) >= 12 ? "PM" : "AM"}`;
}

export function mapBookingRow(row) {
  let notifications = {};
  try {
    notifications = JSON.parse(row.notifications_json || "{}");
  } catch {
    notifications = {};
  }
  return {
    id: row.id,
    code: row.code,
    serviceId: row.service_id,
    serviceName: row.service_name,
    duration: Number(row.duration),
    price: Number(row.price),
    barberId: row.barber_id,
    barberName: row.barber_name,
    date: row.booking_date,
    time: row.booking_time,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    clientEmail: row.client_email,
    notes: row.notes || "",
    status: row.status,
    notifications,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function loadSettingsMap(env) {
  const res = await env.DB.prepare("SELECT key, value FROM settings").all();
  const map = { ...REMINDER_DEFAULT_SETTINGS };
  for (const row of res.results || []) map[row.key] = row.value;
  return map;
}
