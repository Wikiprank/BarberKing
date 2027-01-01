/**
 * Reglas de negocio para validar horarios de reserva en el servidor.
 */
import {
  isValidDateStr,
  isValidTimeStr,
  parseClosedDays,
  parseSettingNumber,
  shopNowParts,
  timeToMinutes,
  weekdayOfDateStr
} from "./utils.js";

export function timeOffOverlaps(block, date, startMin, endMin) {
  if (!block) return false;
  if (block.start_date > date || block.end_date < date) return false;
  if (Number(block.all_day) === 1 || !block.start_time || !block.end_time) return true;
  const bs = timeToMinutes(block.start_time);
  const be = timeToMinutes(block.end_time);
  return startMin < be && endMin > bs;
}

export async function findBlockingTimeOff(env, date, startMin, endMin, barberId) {
  const res = await env.DB.prepare(
    `SELECT * FROM time_off
     WHERE start_date <= ? AND end_date >= ? AND (barber_id = '*' OR barber_id = ?)`
  ).bind(date, date, barberId).all();
  return (res.results || []).find((b) => timeOffOverlaps(b, date, startMin, endMin)) || null;
}

export async function hasBookingConflict(env, { date, time, duration, barberId, excludeId = "" }) {
  const start = timeToMinutes(time);
  const res = await env.DB.prepare(
    `SELECT id, booking_time, duration FROM bookings
     WHERE booking_date = ? AND barber_id = ? AND status != 'cancelada' AND id != ?`
  ).bind(date, barberId, excludeId).all();
  return (res.results || []).some((row) => {
    const bs = timeToMinutes(row.booking_time);
    const be = bs + Number(row.duration || 45);
    return start < be && start + duration > bs;
  });
}

/**
 * Valida fecha, hora, día cerrado, horario de apertura y bloqueos.
 * Devuelve null si todo está correcto o { error, status }.
 */
export async function validateBookingSlot({ env, settings, date, time, duration, barberId, nowMs = Date.now() }) {
  if (!isValidDateStr(date)) return { error: "Fecha de reserva inválida", status: 400 };
  if (!isValidTimeStr(time)) return { error: "Hora de reserva inválida", status: 400 };
  const dur = Number(duration);
  if (!Number.isFinite(dur) || dur < 5 || dur > 480) return { error: "Duración inválida", status: 400 };

  const shopNow = shopNowParts(settings, nowMs);
  const maxDate = new Date(Date.parse(`${shopNow.date}T00:00:00Z`) + 60 * 86400000).toISOString().slice(0, 10);
  if (date < shopNow.date) return { error: "No se puede reservar en una fecha pasada", status: 400 };
  if (date > maxDate) return { error: "Solo puedes reservar con hasta 60 días de anticipación", status: 400 };

  const start = timeToMinutes(time);
  const end = start + dur;
  if (date === shopNow.date && start < shopNow.minutes + 5) {
    return { error: "Ese horario ya pasó. Elige uno más tarde.", status: 400 };
  }

  const closedDays = parseClosedDays(settings);
  if (closedDays.includes(weekdayOfDateStr(date))) {
    return { error: "La barbería está cerrada ese día", status: 400 };
  }

  const openHour = Math.min(23, Math.max(0, Math.round(parseSettingNumber(settings, "open_hour", 10))));
  const closeHour = Math.min(24, Math.max(1, Math.round(parseSettingNumber(settings, "close_hour", 21))));
  if (start < openHour * 60 || end > closeHour * 60) {
    return { error: `El horario de atención es de ${openHour}:00 a ${closeHour}:00`, status: 400 };
  }

  const block = await findBlockingTimeOff(env, date, start, end, barberId);
  if (block) {
    const reason = block.reason ? ` (${block.reason})` : "";
    return { error: `Ese horario está bloqueado${reason}. Elige otro.`, status: 409 };
  }

  return null;
}
