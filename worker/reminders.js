/**
 * Recordatorios automáticos (cron del Worker + tabla reminders en D1).
 */
import {
  addDaysToDateStr,
  formatDateEsLong,
  formatTime12,
  isoUtc,
  loadSettingsMap,
  localToUtcIso,
  mapBookingRow,
  pad2,
  parseSettingBool,
  parseSettingNumber,
  shopOffsetMinutes
} from "./utils.js";
import { buildBookingEmailHtml, buildReminderMessage } from "./messages.js";
import { getAutoEmailProvider, getWahaConfig, sendAutoEmail, sendWahaText } from "./notifications.js";

const REMINDER_DISABLED_DETAIL = "Recordatorio desactivado en ajustes";

const REMINDER_CONFIGS = [
  { type: "appointment", flag: "reminder_appointment_enabled", graceMs: 30 * 60000 },
  { type: "haircut", flag: "reminder_haircut_enabled", graceMs: 48 * 3600000 }
];

export function reminderSettingsView(settings, env) {
  return {
    appointmentEnabled: parseSettingBool(settings, "reminder_appointment_enabled"),
    leadMinutes: Math.max(0, Math.round(parseSettingNumber(settings, "reminder_lead_minutes", 0))),
    haircutEnabled: parseSettingBool(settings, "reminder_haircut_enabled"),
    haircutDays: Math.max(1, Math.round(parseSettingNumber(settings, "reminder_haircut_days", 28))),
    haircutHour: Math.min(23, Math.max(0, Math.round(parseSettingNumber(settings, "reminder_haircut_hour", 10)))),
    timezoneOffsetMinutes: shopOffsetMinutes(settings),
    wahaEnabled: getWahaConfig(env, settings).ready
  };
}

export function computeReminderDueAt(bookingRow, type, settings) {
  const offset = shopOffsetMinutes(settings);
  if (type === "appointment") {
    const leadMin = Math.max(0, Math.round(parseSettingNumber(settings, "reminder_lead_minutes", 0)));
    const baseMs = Date.parse(localToUtcIso(bookingRow.booking_date, bookingRow.booking_time, offset));
    return isoUtc(new Date(baseMs - leadMin * 60000));
  }
  const days = Math.max(1, Math.round(parseSettingNumber(settings, "reminder_haircut_days", 28)));
  const hour = Math.min(23, Math.max(0, Math.round(parseSettingNumber(settings, "reminder_haircut_hour", 10))));
  const nextDate = addDaysToDateStr(bookingRow.booking_date, days);
  return localToUtcIso(nextDate, `${pad2(hour)}:00`, offset);
}

export async function upsertRemindersForBooking(env, bookingRow, settings) {
  if (!bookingRow || bookingRow.status === "cancelada") return;
  const types = [];
  if (parseSettingBool(settings, "reminder_appointment_enabled")) types.push("appointment");
  if (parseSettingBool(settings, "reminder_haircut_enabled")) types.push("haircut");
  const stmts = types.map((type) => {
    const dueAt = computeReminderDueAt(bookingRow, type, settings);
    const id = `${bookingRow.id}:${type}`;
    return env.DB.prepare(
      `INSERT INTO reminders (id, booking_id, type, due_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(booking_id, type) DO UPDATE SET
         due_at = excluded.due_at,
         status = CASE WHEN reminders.status = 'cancelled' THEN 'pending' ELSE reminders.status END`
    ).bind(id, bookingRow.id, type, dueAt);
  });
  if (stmts.length) await env.DB.batch(stmts);

  // Si el cliente ya agendó una nueva cita, cancelar recordatorios anteriores de "próximo corte".
  if (bookingRow.client_phone || bookingRow.client_email) {
    try {
      await env.DB.prepare(
        `UPDATE reminders
         SET status = 'cancelled', detail = 'El cliente ya agendó una nueva cita'
         WHERE type = 'haircut'
           AND status IN ('pending', 'ready')
           AND booking_id IN (
             SELECT id FROM bookings
             WHERE id != ?
               AND status != 'cancelada'
               AND (client_phone = ? OR lower(client_email) = lower(?))
           )`
      )
        .bind(bookingRow.id, bookingRow.client_phone || "", bookingRow.client_email || "")
        .run();
    } catch (err) {
      console.error("No se pudieron limpiar recordatorios previos:", err);
    }
  }
}

export async function reconcileReminders(env, settings, nowMs) {
  const [bookingsRes, existingRes] = await Promise.all([
    env.DB.prepare("SELECT * FROM bookings WHERE status != 'cancelada'").all(),
    env.DB.prepare("SELECT * FROM reminders").all()
  ]);
  const existing = new Map();
  for (const r of existingRes.results || []) existing.set(`${r.booking_id}:${r.type}`, r);

  const stmts = [];
  for (const cfg of REMINDER_CONFIGS) {
    if (!parseSettingBool(settings, cfg.flag)) {
      stmts.push(
        env.DB.prepare(
          "UPDATE reminders SET status = 'cancelled', detail = ? WHERE type = ? AND status IN ('pending', 'ready')"
        ).bind(REMINDER_DISABLED_DETAIL, cfg.type)
      );
      continue;
    }
    for (const booking of bookingsRes.results || []) {
      const key = `${booking.id}:${cfg.type}`;
      const current = existing.get(key);
      if (cfg.type === "appointment" && booking.status === "completada") {
        if (current && (current.status === "pending" || current.status === "ready")) {
          stmts.push(
            env.DB.prepare(
              "UPDATE reminders SET status = 'cancelled', detail = 'Reserva completada' WHERE id = ?"
            ).bind(current.id)
          );
        }
        continue;
      }
      const dueAt = computeReminderDueAt(booking, cfg.type, settings);
      const dueMs = Date.parse(dueAt);
      if (current) {
        if (current.status === "pending" && current.due_at !== dueAt) {
          stmts.push(
            env.DB.prepare("UPDATE reminders SET due_at = ? WHERE id = ?").bind(dueAt, current.id)
          );
        } else if (current.status === "cancelled" && current.detail === REMINDER_DISABLED_DETAIL) {
          if (dueMs >= nowMs - cfg.graceMs) {
            stmts.push(
              env.DB.prepare(
                "UPDATE reminders SET status = 'pending', due_at = ?, attempts = 0, detail = '' WHERE id = ?"
              ).bind(dueAt, current.id)
            );
          }
        }
        continue;
      }
      if (dueMs < nowMs - cfg.graceMs) continue;
      stmts.push(
        env.DB.prepare(
          "INSERT OR IGNORE INTO reminders (id, booking_id, type, due_at) VALUES (?, ?, ?, ?)"
        ).bind(key, booking.id, cfg.type, dueAt)
      );
    }
  }
  if (stmts.length) await env.DB.batch(stmts);
}

export async function processReminders(env) {
  const now = new Date();
  const nowMs = now.getTime();
  const nowIso = isoUtc(now);
  const startMs = Date.now();
  const maxBatch = 15;
  const timeBudgetMs = 25000;
  const settings = await loadSettingsMap(env);
  const summary = { checked: 0, sent: 0, ready: 0, failed: 0, cancelled: 0, expired: 0, customSent: 0, customFailed: 0 };

  try {
    await reconcileReminders(env, settings, nowMs);
  } catch (err) {
    // Un fallo al reconciliar no debe impedir el envío de los avisos ya programados.
    console.error("Error reconciliando recordatorios:", err);
  }

  const autoProvider = getAutoEmailProvider(env, settings);
  const autoEmailReady = Boolean(
    autoProvider && (autoProvider !== "emailjs" || settings.emailjs_client_template)
  );
  const webhookReady = Boolean(
    parseSettingBool(settings, "whatsapp_webhook_enabled") &&
    settings.whatsapp_webhook_url
  );
  const wahaReady = getWahaConfig(env, settings).ready;

  const dueRes = await env.DB.prepare(
    "SELECT * FROM reminders WHERE status IN ('pending', 'ready') AND due_at <= ? ORDER BY due_at ASC LIMIT ?"
  ).bind(nowIso, maxBatch).all();

  for (const rem of dueRes.results || []) {
    // El cron corre cada minuto: si WAHA tarda, el resto se procesa en la siguiente pasada.
    if (Date.now() - startMs > timeBudgetMs) break;
    summary.checked++;
    const booking = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(rem.booking_id).first();
    if (!booking || booking.status === "cancelada") {
      await env.DB.prepare("UPDATE reminders SET status = 'cancelled', detail = ? WHERE id = ?")
        .bind(!booking ? "Reserva eliminada" : "Reserva cancelada", rem.id).run();
      summary.cancelled++;
      continue;
    }

    const dueMs = Date.parse(rem.due_at);
    const overdueMs = nowMs - dueMs;
    const graceMs = rem.type === "appointment" ? 30 * 60000 : 48 * 3600000;
    if (overdueMs > graceMs) {
      await env.DB.prepare("UPDATE reminders SET status = 'failed', detail = ? WHERE id = ?")
        .bind("Venció sin enviarse (el Worker estuvo inactivo o sin canal configurado)", rem.id).run();
      summary.expired++;
      continue;
    }

    if (!autoEmailReady && !webhookReady && !wahaReady) {
      if (rem.status !== "ready") {
        await env.DB.prepare("UPDATE reminders SET status = 'ready', detail = ? WHERE id = ?")
          .bind("Sin canal automático configurado. Envíalo gratis por WhatsApp desde el panel o activa WhatsApp (WAHA), Gmail gratis (Apps Script) o EmailJS.", rem.id).run();
      }
      summary.ready++;
      continue;
    }

    const currentAttempts = Number(rem.attempts || 0);
    if (currentAttempts >= 3) {
      await env.DB.prepare(
        "UPDATE reminders SET status = 'failed', detail = ? WHERE id = ?"
      ).bind("Reintentos agotados tras 3 intentos fallidos", rem.id).run();
      summary.failed++;
      continue;
    }
    // Reclamo atómico: evita envíos duplicados si dos ejecuciones del cron se solapan.
    const claim = await env.DB.prepare(
      `UPDATE reminders SET attempts = attempts + 1, status = 'ready'
       WHERE id = ? AND attempts = ? AND status IN ('pending', 'ready')`
    ).bind(rem.id, currentAttempts).run();
    if (!claim?.meta?.changes) continue;

    const msg = buildReminderMessage(booking, rem.type, settings, env);
    const channels = [];
    const errors = [];

    if (wahaReady) {
      try {
        await sendWahaText({ env, settings, toPhone: booking.client_phone, text: msg.message });
        channels.push("WAHA");
      } catch (err) {
        errors.push("WAHA: " + (err && err.message ? err.message : String(err)));
      }
    }

    if (webhookReady) {
      try {
        const res = await fetch(settings.whatsapp_webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "barberking_reminder",
            reminderType: rem.type,
            to: booking.client_phone,
            phone: booking.client_phone,
            name: booking.client_name,
            email: booking.client_email,
            subject: msg.subject,
            message: msg.message,
            brand: settings.brand_name || env.BRAND_NAME || "BarberKing",
            booking: mapBookingRow(booking)
          })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        channels.push("webhook");
      } catch (err) {
        errors.push("Webhook: " + (err && err.message ? err.message : String(err)));
      }
    }

    if (autoEmailReady) {
      try {
        const brand = settings.brand_name || env.BRAND_NAME || "BarberKing";
        const currency = settings.currency || env.CURRENCY || "$";
        const address = settings.address || env.SHOP_ADDRESS || "";
        const ownerWa = settings.owner_whatsapp || env.OWNER_WHATSAPP || "18095550199";
        const mappedBooking = mapBookingRow(booking);
        const remHtml = buildBookingEmailHtml({
          brand,
          title: msg.subject,
          subtitle: msg.typeLabel,
          booking: mappedBooking,
          recipientRole: "client",
          currency,
          address,
          ownerWa,
          customBody: msg.message
        });
        const emailRes = await sendAutoEmail({
          env,
          settings,
          to: booking.client_email,
          toName: booking.client_name,
          subject: msg.subject,
          html: remHtml,
          text: msg.message,
          emailJsTemplateId: settings.emailjs_client_template,
          emailJsParams: {
            to_email: booking.client_email,
            to_name: booking.client_name,
            subject: msg.subject,
            message: msg.message,
            reminder_type: rem.type,
            reminder_subject: msg.subject,
            reminder_message: msg.message,
            brand_name: brand,
            booking_code: booking.code,
            client_name: booking.client_name,
            client_phone: `+${booking.client_phone}`,
            client_email: booking.client_email,
            service_name: booking.service_name,
            barber_name: booking.barber_name,
            booking_date: formatDateEsLong(booking.booking_date),
            booking_time: formatTime12(booking.booking_time),
            duration: `${booking.duration} min`,
            price: `${currency}${booking.price}`,
            notes: booking.notes || "Sin notas",
            address
          }
        });
        channels.push(emailRes.provider.toLowerCase());
      } catch (err) {
        errors.push("Correo: " + (err && err.message ? err.message : String(err)));
      }
    }

    if (channels.length) {
      await env.DB.prepare(
        "UPDATE reminders SET status = 'sent', channel = ?, sent_at = datetime('now'), detail = ? WHERE id = ?"
      ).bind(channels.join(","), `${msg.typeLabel} enviado por ${channels.join(" + ")}`, rem.id).run();
      summary.sent++;
    } else {
      const newAttempts = currentAttempts + 1;
      await env.DB.prepare(
        "UPDATE reminders SET status = ?, detail = ? WHERE id = ?"
      ).bind(
        newAttempts >= 3 ? "failed" : "ready",
        errors.join(" | ").slice(0, 500) || "No se pudo enviar el recordatorio",
        rem.id
      ).run();
      summary.failed++;
    }
  }
  await processCustomReminders(env, settings, nowIso, summary, startMs, timeBudgetMs);
  return summary;
}

/**
 * Envía los recordatorios personalizados por cliente (1/2/3 semanas, fecha exacta)
 * usando el mismo canal WAHA que la página de agenda.
 */
export async function processCustomReminders(env, settings, nowIso, summary, startMs = Date.now(), timeBudgetMs = 25000) {
  const dueRes = await env.DB.prepare(
    "SELECT * FROM custom_reminders WHERE status = 'pending' AND due_at <= ? ORDER BY due_at ASC LIMIT 15"
  ).bind(nowIso).all();

  const waha = getWahaConfig(env, settings);
  for (const rem of dueRes.results || []) {
    if (Date.now() - startMs > timeBudgetMs) break;
    const currentAttempts = Number(rem.attempts || 0);
    if (currentAttempts >= 3) {
      await env.DB.prepare("UPDATE custom_reminders SET status = 'failed', note = ? WHERE id = ?")
        .bind("Reintentos agotados tras 3 intentos fallidos", rem.id).run();
      summary.customFailed++;
      continue;
    }
    const claim = await env.DB.prepare(
      `UPDATE custom_reminders SET attempts = attempts + 1
       WHERE id = ? AND attempts = ? AND status = 'pending'`
    ).bind(rem.id, currentAttempts).run();
    if (!claim?.meta?.changes) continue;
    try {
      if (!waha.ready) throw new Error("WAHA no está configurado en el Worker");
      await sendWahaText({ env, settings, toPhone: rem.client_phone, text: rem.message });
      await env.DB.prepare(
        "UPDATE custom_reminders SET status = 'sent', channel = 'WAHA', sent_at = datetime('now'), note = 'Enviado por WAHA' WHERE id = ?"
      ).bind(rem.id).run();
      summary.customSent++;
    } catch (err) {
      const newAttempts = currentAttempts + 1;
      await env.DB.prepare(
        "UPDATE custom_reminders SET status = ?, note = ? WHERE id = ?"
      ).bind(newAttempts >= 3 ? "failed" : "pending", String(err?.message || err).slice(0, 300), rem.id).run();
      summary.customFailed++;
    }
  }
}

export async function sendCustomReminderByWaha(env, reminderId) {
  const settings = await loadSettingsMap(env);
  if (!getWahaConfig(env, settings).ready) {
    throw new Error("WAHA no está configurado en el Worker (WAHA_URL, WAHA_SESSION y secreto WAHA_API_KEY)");
  }
  const rem = await env.DB.prepare("SELECT * FROM custom_reminders WHERE id = ?").bind(reminderId).first();
  if (!rem) throw new Error("Recordatorio personalizado no encontrado");
  const res = await sendWahaText({ env, settings, toPhone: rem.client_phone, text: rem.message });
  await env.DB.prepare(
    "UPDATE custom_reminders SET status = 'sent', channel = 'WAHA', sent_at = datetime('now'), attempts = attempts + 1, note = 'Enviado manualmente por WAHA' WHERE id = ?"
  ).bind(rem.id).run();
  return { ok: true, detail: res.detail };
}

/**
 * Envía un recordatorio puntual por WAHA usando exactamente el mismo
 * canal y formato que la página de agenda, y lo marca como enviado.
 */
export async function sendReminderByWaha(env, reminderId) {
  const settings = await loadSettingsMap(env);
  const waha = getWahaConfig(env, settings);
  if (!waha.ready) {
    throw new Error("WAHA no está configurado en el Worker (WAHA_URL, WAHA_SESSION y secreto WAHA_API_KEY)");
  }

  const rem = await env.DB.prepare("SELECT * FROM reminders WHERE id = ?").bind(reminderId).first();
  if (!rem) throw new Error("Recordatorio no encontrado");
  if (rem.status === "sent") throw new Error("Este recordatorio ya fue enviado");

  const booking = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(rem.booking_id).first();
  if (!booking || booking.status === "cancelada") {
    throw new Error("La reserva asociada no está disponible");
  }

  const msg = buildReminderMessage(booking, rem.type, settings, env);
  const res = await sendWahaText({ env, settings, toPhone: booking.client_phone, text: msg.message });
  await env.DB.prepare(
    "UPDATE reminders SET status = 'sent', channel = 'WAHA', sent_at = datetime('now'), attempts = attempts + 1, detail = ? WHERE id = ?"
  ).bind(`${msg.typeLabel} enviado por WAHA`, rem.id).run();

  return { ok: true, channel: "WAHA", detail: res.detail };
}
