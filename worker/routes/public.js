/**
 * Rutas públicas de la API del Worker: health, catalog, availability y creación de reservas.
 */
import {
  PUBLIC_SETTING_KEYS,
  REMINDER_DEFAULT_SETTINGS,
  checkRateLimit,
  cleanDigits,
  formatDateEsLong,
  formatTime12,
  getClientIp,
  isValidDateStr,
  isValidTimeStr,
  json,
  loadSettingsMap,
  mapBookingRow,
  sha256Hex,
  shopNowParts,
  timeToMinutes
} from "../utils.js";
import { buildBookingEmailHtml, buildBookingMessageTexts, buildWhatsAppLinks } from "../messages.js";
import { getAutoEmailProvider, getWahaConfig, sendAutoEmail, sendWahaText } from "../notifications.js";
import { upsertRemindersForBooking } from "../reminders.js";
import { validateBookingSlot } from "../booking-rules.js";
import { upsertClientFromBooking } from "../clients.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handlePublicRoutes(request, env, path, url) {
  if (request.method === "GET" && path === "/api/health") {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return json({ ok: true, brand: env.BRAND_NAME || "BarberKing", database: "cloudflare-d1" }, 200, env);
  }

  if (request.method === "GET" && path === "/api/catalog") {
    const publicKeys = Array.from(PUBLIC_SETTING_KEYS);
    const placeholders = publicKeys.map(() => "?").join(", ");
    const [servicesRes, barbersRes, settingsRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC").all(),
      env.DB.prepare("SELECT * FROM barbers WHERE is_active = 1 ORDER BY sort_order ASC").all(),
      env.DB.prepare(
        `SELECT key, value FROM settings WHERE key IN (${placeholders}) OR key LIKE 'barber_image_%'`
      ).bind(...publicKeys).all()
    ]);

    const settings = {};
    const imageOverrides = {};
    for (const r of settingsRes.results || []) {
      if (PUBLIC_SETTING_KEYS.has(r.key)) settings[r.key] = r.value;
      else if (r.key.startsWith("barber_image_")) imageOverrides[r.key] = r.value;
    }

    return json(
      {
        settings,
        services: servicesRes.results || [],
        barbers: (barbersRes.results || []).map((b) => ({
          ...b,
          image: imageOverrides[`barber_image_${b.id}`] || b.image,
          specialties: JSON.parse(b.specialties_json || "[]")
        }))
      },
      200,
      env
    );
  }

  if (request.method === "GET" && path === "/api/availability") {
    const date = url.searchParams.get("date") || "";
    if (date && !isValidDateStr(date)) {
      return json({ error: "Fecha inválida" }, 400, env);
    }

    const settings = await loadSettingsMap(env);
    const today = shopNowParts(settings).date;

    const bookingsStmt = date
      ? env.DB.prepare(
          "SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada' AND booking_date = ?"
        ).bind(date)
      : env.DB.prepare(
          "SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada' AND booking_date >= ?"
        ).bind(today);

    const blocksStmt = date
      ? env.DB.prepare(
          "SELECT * FROM time_off WHERE start_date <= ? AND end_date >= ? ORDER BY start_date ASC"
        ).bind(date, date)
      : env.DB.prepare(
          "SELECT * FROM time_off WHERE end_date >= ? ORDER BY start_date ASC"
        ).bind(today);

    const [bookingsRes, blocksRes] = await Promise.all([bookingsStmt.all(), blocksStmt.all()]);
    const busySlots = (bookingsRes.results || []).map((r) => ({
      date: r.booking_date,
      time: r.booking_time,
      duration: Number(r.duration),
      barberId: r.barber_id,
      status: r.status
    }));
    const blocks = (blocksRes.results || []).map((b) => ({
      id: b.id,
      barberId: b.barber_id,
      startDate: b.start_date,
      endDate: b.end_date,
      startTime: b.start_time || "",
      endTime: b.end_time || "",
      allDay: Number(b.all_day) === 1,
      reason: b.reason || ""
    }));
    return json({ busySlots, blocks }, 200, env);
  }

  if (request.method === "POST" && path === "/api/bookings") {
    let p;
    try {
      p = await request.json();
    } catch (_) {
      return json({ error: "Cuerpo de la solicitud inválido." }, 400, env);
    }
    if (!p || typeof p !== "object") {
      return json({ error: "Faltan campos obligatorios de la reserva." }, 400, env);
    }

    const date = String(p.date || "").trim();
    const time = String(p.time || "").trim();
    const barberId = String(p.barberId || "").trim().slice(0, 80);
    const serviceId = String(p.serviceId || "").trim().slice(0, 80);
    const clientName = String(p.clientName || "").trim().replace(/\s+/g, " ").slice(0, 120);
    const clientPhone = cleanDigits(p.clientPhone || "");
    const clientEmail = String(p.clientEmail || "").trim().slice(0, 160);
    const notes = String(p.notes || "").trim().slice(0, 600);

    if (!date || !time || !clientName || !clientPhone || !clientEmail || !barberId || !serviceId) {
      return json({ error: "Faltan campos obligatorios de la reserva." }, 400, env);
    }
    if (clientName.length < 2) {
      return json({ error: "Escribe el nombre completo del cliente." }, 400, env);
    }
    if (!/^\d{7,15}$/.test(clientPhone)) {
      return json({ error: "Teléfono inválido. Usa solo dígitos con código de país." }, 400, env);
    }
    if (!EMAIL_RE.test(clientEmail)) {
      return json({ error: "Correo electrónico inválido." }, 400, env);
    }
    if (!isValidDateStr(date) || !isValidTimeStr(time)) {
      return json({ error: "Fecha u hora inválida." }, 400, env);
    }

    // Límite anti-spam: máximo 10 intentos de reserva por IP cada hora.
    const ipHash = (await sha256Hex(getClientIp(request))).slice(0, 20);
    const limit = await checkRateLimit(env, `booking:${ipHash}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return json({ error: "Demasiadas reservas desde esta conexión. Intenta de nuevo en una hora." }, 429, env);
    }

    let bookingSettings;
    try {
      bookingSettings = await loadSettingsMap(env);
    } catch (settingsErr) {
      console.error("No se pudieron cargar los ajustes:", settingsErr);
      bookingSettings = { ...REMINDER_DEFAULT_SETTINGS };
    }

    // Precio, duración, nombre del servicio y del barbero SIEMPRE salen de D1.
    const [service, barber] = await Promise.all([
      env.DB.prepare("SELECT * FROM services WHERE id = ? AND is_active = 1").bind(serviceId).first(),
      env.DB.prepare("SELECT * FROM barbers WHERE id = ? AND is_active = 1 AND id != 'cualquiera'").bind(barberId).first()
    ]);
    if (!service) return json({ error: "El servicio seleccionado no está disponible." }, 400, env);
    if (!barber) return json({ error: "El barbero seleccionado no está disponible." }, 400, env);

    const duration = Number(service.duration);
    const price = Number(service.price);
    const start = timeToMinutes(time);

    const slotError = await validateBookingSlot({
      env, settings: bookingSettings, date, time, duration, barberId
    });
    if (slotError) return json({ error: slotError.error }, slotError.status, env);

    const id = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const code = `BK-${crypto.randomUUID().replace(/-/g, "").slice(0, 5).toUpperCase()}`;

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

    // Inserción atómica: solo inserta si no existe solapamiento activo para ese barbero.
    // Evita dobles reservas cuando dos clientes confirman al mismo tiempo.
    let insertResult;
    try {
      insertResult = await env.DB.prepare(
        `INSERT INTO bookings
          (id, code, service_id, service_name, duration, price, barber_id, barber_name,
           booking_date, booking_time, client_name, client_phone, client_email, notes, status, notifications_json)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmada', ?
         WHERE NOT EXISTS (
           SELECT 1 FROM bookings
           WHERE booking_date = ? AND barber_id = ? AND status != 'cancelada'
             AND (? < (CAST(substr(booking_time, 1, 2) AS INTEGER) * 60
                      + CAST(substr(booking_time, 4, 2) AS INTEGER)
                      + duration))
             AND (? > (CAST(substr(booking_time, 1, 2) AS INTEGER) * 60
                      + CAST(substr(booking_time, 4, 2) AS INTEGER)))
         )`
      )
        .bind(
          id,
          code,
          service.id,
          service.name,
          duration,
          price,
          barber.id,
          barber.name,
          date,
          time,
          clientName,
          clientPhone,
          clientEmail,
          notes,
          JSON.stringify(notifications),
          date,
          barber.id,
          start,
          start + duration
        )
        .run();
    } catch (err) {
      const msg = String(err?.message || err);
      if (/UNIQUE|constraint/i.test(msg)) {
        return json({ error: "Ese horario acaba de ser reservado. Por favor elige otro." }, 409, env);
      }
      throw err;
    }

    if (!insertResult?.meta?.changes) {
      return json({ error: "Ese horario acaba de ser reservado. Por favor elige otro." }, 409, env);
    }

    const created = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first();
    const booking = mapBookingRow(created);
    await upsertClientFromBooking(env, created);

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
