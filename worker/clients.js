/**
 * Clientes (CRM): se alimentan automáticamente de las reservas.
 * El id del cliente es su teléfono (solo dígitos con código de país).
 */
import { cleanDigits } from "./utils.js";

export async function upsertClientFromBooking(env, booking) {
  const phone = cleanDigits(booking?.client_phone || booking?.clientPhone || "");
  if (!phone) return;
  const name = String(booking?.client_name || booking?.clientName || "").trim().slice(0, 120);
  const email = String(booking?.client_email || booking?.clientEmail || "").trim().slice(0, 160);
  try {
    await env.DB.prepare(
      `INSERT INTO clients (id, name, email) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = CASE WHEN excluded.name != '' THEN excluded.name ELSE clients.name END,
         email = CASE WHEN excluded.email != '' THEN excluded.email ELSE clients.email END,
         updated_at = datetime('now')`
    ).bind(phone, name, email).run();
  } catch (err) {
    console.error("No se pudo actualizar el cliente:", err);
  }
}

export function mapClientRow(row) {
  return {
    id: row.id,
    phone: row.id,
    name: row.name || "",
    email: row.email || "",
    birthday: row.birthday || "",
    notes: row.notes || "",
    totalBookings: Number(row.total_bookings || 0),
    completedBookings: Number(row.completed_bookings || 0),
    cancelledBookings: Number(row.cancelled_bookings || 0),
    totalSpent: Number(row.total_spent || 0),
    lastVisit: row.last_visit || "",
    lastBookingDate: row.last_booking_date || "",
    firstBookingDate: row.first_visit || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
