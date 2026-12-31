/**
 * Rutas públicas de la API del Worker: health, catalog, availability y creación de reservas.
 */
import {
  PUBLIC_SETTING_KEYS,
  REMINDER_DEFAULT_SETTINGS,
  cleanDigits,
  formatDateEsLong,
  formatTime12,
  json,
  loadSettingsMap,
  mapBookingRow,
  timeToMinutes
} from "../utils.js";
import { buildBookingEmailHtml, buildBookingMessageTexts, buildWhatsAppLinks } from "../messages.js";
import { getAutoEmailProvider, getWahaConfig, sendAutoEmail, sendWahaText } from "../notifications.js";
import { upsertRemindersForBooking } from "../reminders.js";

export async function handlePublicRoutes(request, env, path, url) {
  if (request.method === "GET" && path === "/api/health") {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return json({ ok: true, brand: env.BRAND_NAME || "BarberKing", database: "cloudflare-d1" }, 200, env);
  }

  if (request.method === "GET" && path === "/api/catalog") {
    const [servicesRes, barbersRes, settingsRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC").all(),
      env.DB.prepare("SELECT * FROM barbers WHERE is_active = 1 ORDER BY sort_order ASC").all(),
      env.DB.prepare("SELECT key, value FROM settings").all()
    ]);

    const settings = {};
    const allSettings = {};
    for (const r of settingsRes.results || []) {
      allSettings[r.key] = r.value;
      if (PUBLIC_SETTING_KEYS.has(r.key)) settings[r.key] = r.value;
    }

    return json(
      {
        settings,
        services: servicesRes.results || [],
        barbers: (barbersRes.results || []).map((b) => ({
          ...b,
          image: allSettings[`barber_image_${b.id}`] || b.image,
          specialties: JSON.parse(b.specialties_json || "[]")
        }))
      },
      200,
      env
    );
  }

  if (request.method === "GET" && path === "/api/availability") {
    const date = url.searchParams.get("date") || "";
    const stmt = date
      ? env.DB.prepare(
          "SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada' AND booking_date = ?"
        ).bind(date)
      : env.DB.prepare(
          "SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada'"
        );

    const res = await stmt.all();
    const busySlots = (res.results || []).map((r) => ({
      date: r.booking_date,
      time: r.booking_time,
      duration: Number(r.duration),
      barberId: r.barber_id,
      status: r.status
    }));
    return json({ busySlots }, 200, env);
  }

  if (request.method === "POST" && path === "/api/bookings") {
    const p = await request.json();
    if (!p || !p.date || !p.time || !p.clientName || !p.clientPhone || !p.clientEmail || !p.barberId) {
      return json({ error: "Faltan campos obligatorios de la reserva." }, 400, env);
    }

    const start = timeToMinutes(p.time);
    const duration = Number(p.duration || 45);
    const end = start + duration;

    const existing = await env.DB.prepare(
      "SELECT booking_time, duration FROM bookings WHERE booking_date = ? AND barber_id = ? AND status != 'cancelada'"
    )
      .bind(p.date, p.barberId)
      .all();

    const conflict = (existing.results || []).some((row) => {
      const bs = timeToMinutes(row.booking_time);
      const be = bs + Number(row.duration || 45);
      return start < be && end > bs;
    });

    if (conflict) {
      return json({ error: "Ese horario acaba de ser reservado. Por favor elige otro." }, 409, env);
    }

    const id = p.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const code = p.code || `BK-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const clientPhone = cleanDigits(p.clientPhone);

    let bookingSettings;
    try {
      bookingSettings = await loadSettingsMap(env);
    } catch (settingsErr) {
      console.error("No se pudieron cargar los ajustes:", settingsErr);
      bookingSettings = { ...REMINDER_DEFAULT_SETTINGS };
    }

    const autoEmailProvider = getAutoEmailProvider(env, bookingSettings);
    const emailOwnerReady = Boolean(autoEmailProvider && (autoEmailProvider !== "emailjs" || bookingSettings.emailjs_owner_template));
    const emailClientReady = Boolean(autoEmailProvider && (autoEmailProvider !== "emailjs" || bookingSettings.emailjs_client_template));
    const wahaReady = getWahaConfig(env, bookingSettings).ready;
    const notConfiguredHint = "Configura Gmail gratis (Apps Script), EmailJS o un dominio verificado en Resend";

    const notifications = {
      whatsappOwner: wahaReady
        ? { status: "ready", detail: "Enviando por WhatsApp automático (WAHA)…" }
        : { status: "ready", detail: "Listo para enviar por WhatsApp (gratis)" },
      whatsappClient: wahaReady
        ? { status: "ready", detail: "Enviando pase por WhatsApp automático (WAHA)…" }
        : { status: "ready", detail: "Pase listo para enviar al cliente por WhatsApp" },
      emailOwner: { status: "ready", detail: emailOwnerReady ? "Enviando correo automático…" : notConfiguredHint },
      emailClient: { status: "ready", detail: emailClientReady ? "Enviando correo automático…" : notConfiguredHint }
    };

    await env.DB.prepare(
      `INSERT INTO bookings
        (id, code, service_id, service_name, duration, price, barber_id, barber_name,
         booking_date, booking_time, client_name, client_phone, client_email, notes, status, notifications_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmada', ?)`
    )
      .bind(
        id,
        code,
        p.serviceId || "custom",
        p.serviceName || "Servicio",
        duration,
        Number(p.price || 0),
        p.barberId,
        p.barberName || "Especialista",
        p.date,
        p.time,
        String(p.clientName).trim(),
        clientPhone,
        String(p.clientEmail).trim(),
        String(p.notes || "").trim(),
        JSON.stringify(notifications)
      )
      .run();

    const created = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first();
    const booking = mapBookingRow(created);

    try {
      await upsertRemindersForBooking(env, created, bookingSettings);
    } catch (reminderErr) {
      console.error("No se pudieron programar los recordatorios:", reminderErr);
    }

    const texts = buildBookingMessageTexts(booking, env, bookingSettings);
    const ownerWa = bookingSettings.owner_whatsapp || env.OWNER_WHATSAPP || "18095550199";
    const baseEmailParams = {
      brand_name: texts.brand,
      booking_code: booking.code,
      client_name: booking.clientName,
      client_phone: `+${booking.clientPhone}`,
      client_email: booking.clientEmail,
      service_name: booking.serviceName,
      barber_name: booking.barberName,
      booking_date: formatDateEsLong(booking.date),
      booking_time: formatTime12(booking.time),
      duration: `${booking.duration} min`,
      price: `${texts.currency}${booking.price}`,
      notes: booking.notes || "Sin notas",
      address: texts.address,
      reminder_type: "new_booking"
    };

    const notificationTasks = [];
    if (wahaReady) {
      const ownerWaPhone = bookingSettings.owner_whatsapp || env.OWNER_WHATSAPP || "18095550199";
      notificationTasks.push(
        sendWahaText({ env, settings: bookingSettings, toPhone: ownerWaPhone, text: texts.ownerMsg })
          .then((res) => { notifications.whatsappOwner = { status: "sent", detail: res.detail }; })
          .catch((err) => { notifications.whatsappOwner = { status: "error", detail: err?.message || String(err) }; }),
        sendWahaText({ env, settings: bookingSettings, toPhone: booking.clientPhone, text: texts.clientMsg })
          .then((res) => { notifications.whatsappClient = { status: "sent", detail: res.detail }; })
          .catch((err) => { notifications.whatsappClient = { status: "error", detail: err?.message || String(err) }; })
      );
    }

    if (emailOwnerReady) {
      const ownerTo = bookingSettings.owner_email || env.OWNER_EMAIL || "dueno@barberking.com";
      const ownerSubject = `Nueva cita ${booking.code} — ${booking.clientName} (${formatTime12(booking.time)})`;
      const ownerHtml = buildBookingEmailHtml({
        brand: texts.brand,
        title: "Nueva cita agendada",
        subtitle: "Notificación automática de reserva",
        booking,
        recipientRole: "owner",
        currency: texts.currency,
        address: texts.address,
        ownerWa
      });
      notificationTasks.push(
        sendAutoEmail({
          env,
          settings: bookingSettings,
          to: ownerTo,
          toName: bookingSettings.owner_name || "Dueño",
          subject: ownerSubject,
          html: ownerHtml,
          text: texts.ownerMsg.replace(/\*/g, ""),
          emailJsTemplateId: bookingSettings.emailjs_owner_template,
          emailJsParams: {
            ...baseEmailParams,
            to_email: ownerTo,
            to_name: bookingSettings.owner_name || "Dueño",
            subject: ownerSubject,
            message: texts.ownerMsg.replace(/\*/g, "")
          }
        })
          .then((res) => { notifications.emailOwner = { status: "sent", detail: `${res.detail} (${res.provider})` }; })
          .catch((err) => { notifications.emailOwner = { status: "error", detail: err?.message || String(err) }; })
      );
    }

    if (emailClientReady) {
      const clientSubject = `Tu cita en ${texts.brand} está confirmada — ${booking.code}`;
      const clientHtml = buildBookingEmailHtml({
        brand: texts.brand,
        title: "¡Tu cita está confirmada!",
        subtitle: "Presenta tu código VIP al llegar",
        booking,
        recipientRole: "client",
        currency: texts.currency,
        address: texts.address,
        ownerWa
      });
      notificationTasks.push(
        sendAutoEmail({
          env,
          settings: bookingSettings,
          to: booking.clientEmail,
          toName: booking.clientName,
          subject: clientSubject,
          html: clientHtml,
          text: texts.clientMsg.replace(/\*/g, ""),
          emailJsTemplateId: bookingSettings.emailjs_client_template,
          emailJsParams: {
            ...baseEmailParams,
            to_email: booking.clientEmail,
            to_name: booking.clientName,
            subject: clientSubject,
            message: texts.clientMsg.replace(/\*/g, "")
          }
        })
          .then((res) => { notifications.emailClient = { status: "sent", detail: `${res.detail} (${res.provider})` }; })
          .catch((err) => { notifications.emailClient = { status: "error", detail: err?.message || String(err) }; })
      );
    }

    if (notificationTasks.length) {
      await Promise.all(notificationTasks);
      try {
        await env.DB.prepare(
          "UPDATE bookings SET notifications_json = ?, updated_at = datetime('now') WHERE id = ?"
        ).bind(JSON.stringify(notifications), id).run();
        booking.notifications = notifications;
      } catch (updateErr) {
        console.error("No se pudieron guardar las notificaciones:", updateErr);
      }
    }

    return json({ booking, whatsappLinks: buildWhatsAppLinks(booking, env, bookingSettings) }, 201, env);
  }

  return null;
}
