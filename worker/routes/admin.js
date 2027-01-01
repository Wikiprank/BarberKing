/**
 * Rutas protegidas del panel de administración (requieren header x-admin-pin).
 */
import {
  cleanDigits,
  formatDateEsLong,
  formatTime12,
  isAdmin,
  isoUtc,
  json,
  loadSettingsMap,
  mapBookingRow,
  parseSettingBool
} from "../utils.js";
import { buildBookingEmailHtml, buildReminderMessage } from "../messages.js";
import { getAutoEmailProvider, getWahaConfig, sendAutoEmail, sendWahaText } from "../notifications.js";
import {
  processReminders,
  reconcileReminders,
  reminderSettingsView,
  sendCustomReminderByWaha,
  sendReminderByWaha,
  upsertRemindersForBooking
} from "../reminders.js";

const UNAUTHORIZED = (env) => json({ error: "PIN de administrador inválido" }, 401, env);

export async function handleAdminRoutes(request, env, path) {
  if (request.method === "GET" && path === "/api/bookings") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const res = await env.DB.prepare("SELECT * FROM bookings ORDER BY created_at DESC").all();
    return json({ bookings: (res.results || []).map(mapBookingRow) }, 200, env);
  }

  const bookingMatch = path.match(/^\/api\/bookings\/([^/]+)$/);
  if (bookingMatch && request.method === "PATCH") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const id = decodeURIComponent(bookingMatch[1]);
    const body = await request.json();
    const allowed = ["confirmada", "completada", "cancelada"];
    if (!allowed.includes(body?.status)) return json({ error: "Estado inválido" }, 400, env);

    await env.DB.prepare("UPDATE bookings SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(body.status, id).run();
    const updated = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first();
    if (!updated) return json({ error: "Cita no encontrada" }, 404, env);

    try {
      if (body.status === "cancelada") {
        await env.DB.prepare(
          "UPDATE reminders SET status = 'cancelled', detail = 'Reserva cancelada' WHERE booking_id = ? AND status IN ('pending', 'ready', 'failed')"
        ).bind(id).run();
      } else if (body.status === "completada") {
        await env.DB.prepare(
          "UPDATE reminders SET status = 'cancelled', detail = 'Reserva completada' WHERE booking_id = ? AND type = 'appointment' AND status IN ('pending', 'ready')"
        ).bind(id).run();
      } else {
        const reminderSettings = await loadSettingsMap(env);
        await upsertRemindersForBooking(env, updated, reminderSettings);
      }
    } catch (reminderErr) {
      console.error("No se pudieron actualizar los recordatorios:", reminderErr);
    }
    return json({ booking: mapBookingRow(updated) }, 200, env);
  }

  if (bookingMatch && request.method === "DELETE") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const id = decodeURIComponent(bookingMatch[1]);
    await env.DB.prepare("DELETE FROM reminders WHERE booking_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM bookings WHERE id = ?").bind(id).run();
    return json({ ok: true }, 200, env);
  }

  if (request.method === "GET" && path === "/api/settings") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const res = await env.DB.prepare("SELECT key, value FROM settings").all();
    const settings = {};
    for (const r of res.results || []) settings[r.key] = r.value;
    return json({ settings }, 200, env);
  }

  if (request.method === "PUT" && path === "/api/settings") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const body = await request.json();
    const stmts = Object.entries(body || {}).map(([k, v]) =>
      env.DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(String(k), typeof v === "string" ? v : JSON.stringify(v))
    );
    if (stmts.length) await env.DB.batch(stmts);
    const keys = Object.keys(body || {});
    if (keys.some((k) => k.startsWith("reminder_") || k === "timezone_offset_minutes")) {
      try {
        const reminderSettings = await loadSettingsMap(env);
        await reconcileReminders(env, reminderSettings, Date.now());
      } catch (reminderErr) {
        console.error("No se pudieron recalcular los recordatorios:", reminderErr);
      }
    }
    return json({ ok: true }, 200, env);
  }

  if (request.method === "GET" && path === "/api/reminders") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const settings = await loadSettingsMap(env);
    const res = await env.DB.prepare(
      `SELECT r.id, r.booking_id, r.type, r.due_at, r.status, r.channel, r.attempts,
              r.sent_at, r.detail, r.created_at,
              b.code, b.service_id, b.service_name, b.duration, b.price,
              b.barber_id, b.barber_name, b.booking_date, b.booking_time,
              b.client_name, b.client_phone, b.client_email, b.notes,
              b.status AS booking_status
       FROM reminders r
       JOIN bookings b ON b.id = r.booking_id
       ORDER BY CASE r.status WHEN 'pending' THEN 0 WHEN 'ready' THEN 1 WHEN 'failed' THEN 2 ELSE 3 END,
                r.due_at ASC
       LIMIT 200`
    ).all();

    const reminders = (res.results || []).map((r) => {
      const msg = buildReminderMessage(r, r.type, settings, env);
      return {
        id: r.id,
        bookingId: r.booking_id,
        type: r.type,
        dueAt: r.due_at,
        status: r.status,
        channel: r.channel || "",
        attempts: Number(r.attempts || 0),
        sentAt: r.sent_at,
        detail: r.detail || "",
        createdAt: r.created_at,
        subject: msg.subject,
        message: msg.message,
        booking: {
          id: r.booking_id,
          code: r.code,
          serviceId: r.service_id,
          serviceName: r.service_name,
          duration: Number(r.duration),
          price: Number(r.price),
          barberId: r.barber_id,
          barberName: r.barber_name,
          date: r.booking_date,
          time: r.booking_time,
          clientName: r.client_name,
          clientPhone: r.client_phone,
          clientEmail: r.client_email,
          notes: r.notes || "",
          status: r.booking_status
        }
      };
    });

    return json(
      { reminders, reminderSettings: reminderSettingsView(settings, env), serverTime: isoUtc(new Date()) },
      200,
      env
    );
  }

  if (request.method === "POST" && path === "/api/reminders/run") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const summary = await processReminders(env);
    return json({ ok: true, summary }, 200, env);
  }

  // ── Control de pagos a barberos ────────────────────────────
  if (path === "/api/payroll" && request.method === "GET") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const res = await env.DB.prepare("SELECT * FROM barber_payments ORDER BY paid_at DESC, rowid DESC LIMIT 300").all();
    return json({ payments: res.results || [] }, 200, env);
  }

  if (path === "/api/payroll" && request.method === "POST") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const body = await request.json();
    const id = crypto.randomUUID();
    const num = (v, fallback = 0) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : fallback;
    };
    const row = {
      id,
      barber_id: String(body?.barberId || "").slice(0, 80),
      barber_name: String(body?.barberName || "").slice(0, 120),
      period_from: String(body?.periodFrom || "").slice(0, 20),
      period_to: String(body?.periodTo || "").slice(0, 20),
      haircuts: Math.max(0, Math.round(num(body?.haircuts))),
      gross_amount: Math.max(0, num(body?.grossAmount)),
      commission_pct: Math.min(100, Math.max(0, num(body?.commissionPct, 50))),
      amount_paid: Math.max(0, num(body?.amountPaid)),
      note: String(body?.note || "").slice(0, 300)
    };
    if (!row.barber_id || !row.barber_name) {
      return json({ error: "Falta el barbero" }, 400, env);
    }
    await env.DB.prepare(
      `INSERT INTO barber_payments
        (id, barber_id, barber_name, period_from, period_to, haircuts, gross_amount, commission_pct, amount_paid, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(row.id, row.barber_id, row.barber_name, row.period_from, row.period_to,
        row.haircuts, row.gross_amount, row.commission_pct, row.amount_paid, row.note)
      .run();
    return json({ ok: true, payment: row }, 200, env);
  }

  const paymentDeleteMatch = path.match(/^\/api\/payroll\/([^/]+)$/);
  if (paymentDeleteMatch && request.method === "DELETE") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const id = decodeURIComponent(paymentDeleteMatch[1]);
    await env.DB.prepare("DELETE FROM barber_payments WHERE id = ?").bind(id).run();
    return json({ ok: true }, 200, env);
  }

  // ── Gestión del equipo de barberos ─────────────────────────
  const barberImageKey = (id) => `barber_image_${id}`;

  async function loadBarbersWithImages(env, includeInactive = true) {
    const [barbersRes, settingsRes] = await Promise.all([
      env.DB.prepare(
        includeInactive
          ? "SELECT * FROM barbers ORDER BY sort_order ASC, name ASC"
          : "SELECT * FROM barbers WHERE is_active = 1 ORDER BY sort_order ASC"
      ).all(),
      env.DB.prepare("SELECT key, value FROM settings WHERE key LIKE 'barber_image_%'").all()
    ]);
    const images = new Map((settingsRes.results || []).map((r) => [r.key, r.value]));
    return (barbersRes.results || []).map((b) => ({
      ...b,
      image: images.get(barberImageKey(b.id)) || b.image,
      specialties: JSON.parse(b.specialties_json || "[]")
    }));
  }

  function parseBarberInput(body) {
    const str = (v, max = 120) => String(v ?? "").trim().slice(0, max);
    const specialties = Array.isArray(body.specialties)
      ? body.specialties
      : String(body.specialties || "").split(/[,;]/);
    return {
      name: str(body.name, 120),
      role: str(body.role, 120) || "Master Barber",
      experience: str(body.experience, 120),
      rating: str(body.rating, 10) || "5.0",
      reviews: Math.max(0, Math.round(Number(body.reviews) || 0)),
      image: str(body.image, 400),
      specialties: specialties.map((s) => String(s).trim()).filter(Boolean).slice(0, 12),
      imageData: typeof body.imageData === "string" ? body.imageData : undefined
    };
  }

  async function saveBarberImage(env, id, imageData, imageUrl) {
    const key = barberImageKey(id);
    if (imageData && /^data:image\/(webp|jpeg|png);base64,/i.test(imageData) && imageData.length <= 250000) {
      await env.DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(key, imageData).run();
      return imageData;
    }
    if (imageData === "" || (imageUrl && !imageUrl.startsWith("data:"))) {
      await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind(key).run();
      return imageUrl;
    }
    const cur = await env.DB.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
    return cur ? cur.value : imageUrl;
  }

  if (path === "/api/barbers" && request.method === "GET") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    return json({ barbers: await loadBarbersWithImages(env, true) }, 200, env);
  }

  if (path === "/api/barbers" && request.method === "POST") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const body = await request.json();
    const input = parseBarberInput(body || {});
    if (!input.name) return json({ error: "Escribe el nombre del barbero" }, 400, env);
    const slug = input.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42) || "barbero";
    const id = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
    const orderRes = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM barbers").first();
    const sortOrder = Number(orderRes?.nextOrder || 1);
    const finalImage = await saveBarberImage(env, id, input.imageData, input.image);
    await env.DB.prepare(
      `INSERT INTO barbers
        (id, name, role, experience, rating, reviews, image, specialties_json, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).bind(id, input.name, input.role, input.experience, input.rating, input.reviews,
      finalImage, JSON.stringify(input.specialties), sortOrder).run();
    return json({ ok: true, barber: { id, ...input, image: finalImage, is_active: 1, sort_order: sortOrder } }, 200, env);
  }

  const barberMatch = path.match(/^\/api\/barbers\/([^/]+)$/);
  if (barberMatch && request.method === "PATCH") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const id = decodeURIComponent(barberMatch[1]);
    const existing = await env.DB.prepare("SELECT * FROM barbers WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Barbero no encontrado" }, 404, env);
    const body = await request.json();
    const input = parseBarberInput({ ...existing, specialties: JSON.parse(existing.specialties_json || "[]"), ...body });
    const finalImage = await saveBarberImage(env, id, input.imageData, input.image);
    const isActive = body?.isActive === undefined
      ? Number(existing.is_active ?? 1)
      : body.isActive ? 1 : 0;
    await env.DB.prepare(
      `UPDATE barbers
          SET name = ?, role = ?, experience = ?, rating = ?, reviews = ?, image = ?,
              specialties_json = ?, is_active = ?
        WHERE id = ?`
    ).bind(input.name || existing.name, input.role, input.experience, input.rating,
      input.reviews, finalImage, JSON.stringify(input.specialties), isActive, id).run();
    return json({ ok: true }, 200, env);
  }

  if (barberMatch && request.method === "DELETE") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const id = decodeURIComponent(barberMatch[1]);
    await env.DB.prepare("UPDATE barbers SET is_active = 0 WHERE id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind(barberImageKey(id)).run();
    return json({ ok: true }, 200, env);
  }

  // ── Diagnóstico de conexión (D1 + WAHA, sin enviar mensajes) ─
  if (path === "/api/connection-status" && request.method === "GET") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    let d1 = "ok";
    try { await env.DB.prepare("SELECT 1 AS ok").first(); }
    catch (err) { d1 = "error: " + (err?.message || String(err)); }

    const settings = await loadSettingsMap(env);
    const waha = getWahaConfig(env, settings);
    let wa = { state: "not_configured", detail: "Configura WAHA_URL, WAHA_SESSION y WAHA_API_KEY en el Worker" };
    if (waha.ready) {
      try {
        let res = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          const controller = new AbortController();
          const t = setTimeout(() => controller.abort(), 20000);
          res = await fetch(`${waha.url}/api/sessions`, {
            headers: waha.apiKey ? { "X-Api-Key": waha.apiKey } : {},
            signal: controller.signal
          });
          clearTimeout(t);
          if (res.ok) break;
          // En hosting gratuito WAHA puede responder 503 "still waking up" al despertar
          if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const sessions = await res.json();
        const found = Array.isArray(sessions)
          ? sessions.find((s) => s.name === waha.session || s.id === waha.session)
          : null;
        if (!found) wa = { state: "missing_session", detail: `La sesión "${waha.session}" no aparece en WAHA` };
        else if (String(found.status || "").toUpperCase() === "WORKING") {
          wa = { state: "working", detail: `Sesión ${waha.session} ACTIVA (WORKING)` };
        } else {
          wa = { state: found.status || "unknown", detail: `Sesión ${waha.session}: ${found.status || "sin estado"} (escanea el QR en WAHA)` };
        }
      } catch (err) {
        wa = { state: "error", detail: "No se pudo contactar WAHA: " + (err?.message || String(err)) };
      }
    }
    return json({ ok: d1 === "ok" && wa.state === "working", d1, whatsapp: wa }, 200, env);
  }

  // ── Limpieza total conservando maestros, servicios y ajustes ─
  if (path === "/api/reset-data" && request.method === "POST") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const body = await request.json().catch(() => ({}));
    if (String(body?.confirm || "") !== "LIMPIAR") {
      return json({ error: 'Escribe LIMPIAR para confirmar la limpieza' }, 400, env);
    }
    const counts = {};
    for (const [label, table] of [
      ["notificaciones", "notification_logs"],
      ["recordatorios", "reminders"],
      ["recordatoriosPersonalizados", "custom_reminders"],
      ["pagos", "barber_payments"],
      ["citas", "bookings"]
    ]) {
      const res = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first();
      counts[label] = Number(res?.n || 0);
      await env.DB.prepare(`DELETE FROM ${table}`).run();
    }
    return json({ ok: true, deleted: counts, kept: ["barbers", "services", "settings"] }, 200, env);
  }

  // ── Recordatorios personalizados por cliente ──────────────
  if (path === "/api/custom-reminders" && request.method === "GET") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const res = await env.DB.prepare("SELECT * FROM custom_reminders ORDER BY due_at ASC LIMIT 300").all();
    return json({ reminders: res.results || [] }, 200, env);
  }

  if (path === "/api/custom-reminders" && request.method === "POST") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const body = await request.json();
    const phone = cleanDigits(body?.clientPhone || "");
    const name = String(body?.clientName || "").trim().slice(0, 120);
    const dueAt = String(body?.dueAt || "").trim();
    if (!name || !phone || !/^\d{8,15}$/.test(phone) || Number.isNaN(Date.parse(dueAt))) {
      return json({ error: "Completa nombre, teléfono válido y fecha/hora del recordatorio" }, 400, env);
    }
    const settings = await loadSettingsMap(env);
    const brand = settings.brand_name || env.BRAND_NAME || "BarberKing";
    const siteUrl = String(env.PUBLIC_SITE_URL || "https://barberking.bqto.workers.dev").replace(/\/+$/, "");
    const firstName = name.split(/\s+/)[0];
    const message = String(body?.message || "").trim().slice(0, 1500) ||
      `Hola ${firstName} 👋 Te recordamos desde ${brand} tu próximo corte. Agenda tu cita respondiendo este mensaje o en ${siteUrl}/agendar.html.`;
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO custom_reminders (id, client_name, client_phone, message, due_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(id, name, phone, message, new Date(dueAt).toISOString()).run();
    return json({ ok: true, id }, 200, env);
  }

  const customSendMatch = path.match(/^\/api\/custom-reminders\/([^/]+)\/send$/);
  if (customSendMatch && request.method === "POST") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    try {
      return json(await sendCustomReminderByWaha(env, decodeURIComponent(customSendMatch[1])), 200, env);
    } catch (err) {
      return json({ error: err && err.message ? err.message : "No se pudo enviar por WAHA" }, 400, env);
    }
  }

  const customMatch = path.match(/^\/api\/custom-reminders\/([^/]+)$/);
  if (customMatch && request.method === "PATCH") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const id = decodeURIComponent(customMatch[1]);
    const body = await request.json();
    const existing = await env.DB.prepare("SELECT * FROM custom_reminders WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Recordatorio no encontrado" }, 404, env);
    const allowed = ["pending", "sent", "cancelled"];
    if (body?.status !== undefined && !allowed.includes(body.status)) {
      return json({ error: "Estado inválido" }, 400, env);
    }
    const status = body?.status ?? existing.status;
    const dueAt = body?.dueAt ? new Date(body.dueAt).toISOString() : existing.due_at;
    const message = body?.message !== undefined ? String(body.message).trim().slice(0, 1500) || existing.message : existing.message;
    await env.DB.prepare("UPDATE custom_reminders SET status = ?, due_at = ?, message = ? WHERE id = ?")
      .bind(status, dueAt, message, id).run();
    return json({ ok: true }, 200, env);
  }

  if (customMatch && request.method === "DELETE") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    await env.DB.prepare("DELETE FROM custom_reminders WHERE id = ?").bind(decodeURIComponent(customMatch[1])).run();
    return json({ ok: true }, 200, env);
  }

  const reminderSendMatch = path.match(/^\/api\/reminders\/([^/]+)\/send$/);
  if (reminderSendMatch && request.method === "POST") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    try {
      const result = await sendReminderByWaha(env, decodeURIComponent(reminderSendMatch[1]));
      return json(result, 200, env);
    } catch (err) {
      return json({ error: err && err.message ? err.message : "No se pudo enviar por WAHA" }, 400, env);
    }
  }

  const reminderMatch = path.match(/^\/api\/reminders\/([^/]+)$/);
  if (reminderMatch && request.method === "PATCH") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const id = decodeURIComponent(reminderMatch[1]);
    const body = await request.json();
    const allowed = ["pending", "sent", "cancelled"];
    if (!allowed.includes(body?.status)) return json({ error: "Estado inválido" }, 400, env);
    const existing = await env.DB.prepare("SELECT * FROM reminders WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Recordatorio no encontrado" }, 404, env);

    if (body.status === "sent") {
      await env.DB.prepare(
        "UPDATE reminders SET status = 'sent', channel = 'manual', sent_at = datetime('now'), detail = 'Enviado por WhatsApp desde el panel' WHERE id = ?"
      ).bind(id).run();
    } else if (body.status === "cancelled") {
      await env.DB.prepare(
        "UPDATE reminders SET status = 'cancelled', detail = 'Cancelado desde el panel' WHERE id = ?"
      ).bind(id).run();
    } else {
      await env.DB.prepare(
        "UPDATE reminders SET status = 'pending', attempts = 0, detail = 'Reprogramado desde el panel' WHERE id = ?"
      ).bind(id).run();
    }
    const updated = await env.DB.prepare("SELECT * FROM reminders WHERE id = ?").bind(id).first();
    return json({ ok: true, reminder: updated }, 200, env);
  }

  if (request.method === "POST" && path === "/api/test-notifications") {
    if (!isAdmin(request, env)) return UNAUTHORIZED(env);
    const settings = await loadSettingsMap(env);
    const brand = settings.brand_name || env.BRAND_NAME || "BarberKing";
    const tested = [];
    const failures = [];
    const today = new Date().toISOString().slice(0, 10);

    const autoProvider = getAutoEmailProvider(env, settings);
    const canSendEmail = Boolean(autoProvider && (autoProvider !== "emailjs" || settings.emailjs_owner_template || settings.emailjs_client_template));
    if (canSendEmail) {
      const to = settings.owner_email || env.OWNER_EMAIL || "dueno@barberking.com";
      const ownerWa = settings.owner_whatsapp || env.OWNER_WHATSAPP || "18095550199";
      const sampleBooking = {
        code: "BK-TEST",
        clientName: "Cliente de prueba",
        clientPhone: ownerWa,
        clientEmail: to,
        serviceName: "Degradado Clásico",
        barberName: "Josue Escobar",
        date: today,
        time: "10:00",
        duration: 45,
        price: 25,
        notes: "Correo de prueba automática"
      };
      const emailTemplate = settings.emailjs_owner_template || settings.emailjs_client_template;
      try {
        const res = await sendAutoEmail({
          env,
          settings,
          to,
          toName: settings.owner_name || "Dueño",
          subject: `Prueba automática de ${brand}`,
          html: buildBookingEmailHtml({
            brand,
            title: "Correo automático activo",
            subtitle: "Tu integración de correo en BarberKing funciona",
            booking: sampleBooking,
            recipientRole: "owner",
            currency: settings.currency || env.CURRENCY || "$",
            address: settings.address || env.SHOP_ADDRESS || "",
            ownerWa,
            customBody: `Hola, este es un correo de prueba de ${brand}. Los correos a clientes y al dueño ya se envían automáticamente al confirmar cada cita.`
          }),
          text: `Hola, este es un correo de prueba de ${brand}. El envío automático ya funciona.`,
          emailJsTemplateId: emailTemplate,
          emailJsParams: {
            to_email: to,
            to_name: settings.owner_name || "Dueño",
            subject: `Prueba de alertas de ${brand}`,
            message: `Hola, este es un correo de prueba de ${brand}.`,
            brand_name: brand,
            booking_code: "PRUEBA",
            client_name: "Cliente de prueba",
            client_phone: "",
            client_email: to,
            service_name: "Servicio de prueba",
            barber_name: "Equipo",
            booking_date: formatDateEsLong(today),
            booking_time: formatTime12("10:00"),
            duration: "30 min",
            price: `${settings.currency || env.CURRENCY || "$"}0`,
            notes: "Prueba",
            address: settings.address || env.SHOP_ADDRESS || ""
          }
        });
        tested.push(`${res.detail} (${res.provider})`);
      } catch (err) {
        failures.push("Correo: " + (err?.message || String(err)));
      }
    }

    if (getWahaConfig(env, settings).ready) {
      const ownerWa = settings.owner_whatsapp || env.OWNER_WHATSAPP || "18095550199";
      try {
        const res = await sendWahaText({
          env,
          settings,
          toPhone: ownerWa,
          text: `Prueba automática de ${brand}: tu WhatsApp de dueño está conectado con WAHA y recibirás aquí las alertas de nuevas citas y recordatorios.`
        });
        tested.push(`${res.detail} (${res.provider})`);
      } catch (err) {
        failures.push("WhatsApp WAHA: " + (err?.message || String(err)));
      }
    }

    if (parseSettingBool(settings, "whatsapp_webhook_enabled") && settings.whatsapp_webhook_url) {
      try {
        const res = await fetch(settings.whatsapp_webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "barberking_test",
            brand,
            message: `Prueba de webhook desde ${brand}`,
            sentAt: isoUtc(new Date())
          })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        tested.push("webhook de WhatsApp respondió correctamente");
      } catch (err) {
        failures.push("Webhook: " + (err?.message || String(err)));
      }
    }

    if (!tested.length && !failures.length) {
      return json(
        {
          ok: true,
          message: "No hay canal automático activo. Configura WhatsApp (WAHA), Gmail gratis (Apps Script, ver README) o EmailJS en Ajustes para correos automáticos; mientras tanto puedes enviar por WhatsApp desde Recordatorios con un clic."
        },
        200,
        env
      );
    }
    const message = failures.length
      ? `${tested.length ? tested.join("; ") + ". " : ""}Falló: ${failures.join("; ")}`
      : `${tested.join("; ")}.`;
    return json({ ok: failures.length === 0, message }, 200, env);
  }

  return null;
}
