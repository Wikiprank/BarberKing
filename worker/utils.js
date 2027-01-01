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
  const expected = env.ADMIN_PIN || "barberking2026";
  return request.headers.get("x-admin-pin") === expected;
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
