/**
 * Rutas protegidas del panel de administración (requieren header x-admin-pin).
 */
import {
  buildHoursLabel,
  cleanDigits,
  corsHeaders,
  countRateLimit,
  formatDateEsLong,
  formatTime12,
  getClientIp,
  isAdmin,
  isoUtc,
  isValidDateStr,
  isValidTimeStr,
  json,
  loadSettingsMap,
  mapBookingRow,
  parseClosedDays,
  parseSettingBool,
  parseSettingNumber,
  recordRateLimit,
  sha256Hex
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
import { validateBookingSlot, hasBookingConflict } from "../booking-rules.js";
import { mapClientRow, upsertClientFromBooking } from "../clients.js";
import { saveBarberImage as storeBarberImage, clearBarberImage } from "../media.js";
import { buildBackup, bookingsCsv, createSnapshot, runMaintenance } from "../backup.js";

const UNAUTHORIZED = (env) => json({ error: "PIN de administrador inválido" }, 401, env);

function mapTimeOffRow(r) {
  return {
    id: r.id,
    barberId: r.barber_id,
    startDate: r.start_date,
    endDate: r.end_date,
    startTime: r.start_time || "",
    endTime: r.end_time || "",
    allDay: Number(r.all_day) === 1,
    reason: r.reason || "",
    createdAt: r.created_at
  };
}

async function adminGuard(request, env) {
  if (isAdmin(request, env)) return null;
  try {
    const ipHash = (await sha256Hex(getClientIp(request))).slice(0, 20);
    const bucket = `admin-fail:${ipHash}`;
    const fails = await countRateLimit(env, bucket, 15 * 60 * 1000);
    if (fails >= 8) {
      return json({ error: "Demasiados intentos fallidos. Espera 15 minutos antes de reintentar." }, 429, env);
    }
    await recordRateLimit(env, bucket);
  } catch (_) {}
  return UNAUTHORIZED(env);
}

export async function handleAdminRoutes(request, env, path) {
  const denied = await adminGuard(request, env);
  if (denied) return denied;

  if (request.method === "GET" && path === "/api/bookings") {
    const url = new URL(request.url);
    const clamp = (v, min, max, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
    };
    const limit = clamp(url.searchParams.get("limit"), 1, 500, 200);
    const offset = clamp(url.searchParams.get("offset"), 0, 1000000, 0);
    const where = [];
    const params = [];
    const status = url.searchParams.get("status") || "";
    if (["confirmada", "completada", "cancelada"].includes(status)) {
      where.push("status = ?"); params.push(status);
    }
    const from = url.searchParams.get("from") || "";
    const to = url.searchParams.get("to") || "";
    if (isValidDateStr(from)) { where.push("booking_date >= ?"); params.push(from); }
    if (isValidDateStr(to)) { where.push("booking_date <= ?"); params.push(to); }
    const barber = url.searchParams.get("barber") || "";
    if (barber) { where.push("barber_id = ?"); params.push(barber); }
    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    if (q) {
      where.push("(client_name LIKE ? OR client_phone LIKE ? OR code LIKE ? OR client_email LIKE ?)");
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const statsSql = `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'confirmada' THEN 1 ELSE 0 END) AS confirmed,
        SUM(CASE WHEN status = 'completada' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN status = 'cancelada' THEN 1 ELSE 0 END) AS cancelled,
        SUM(CASE WHEN status != 'cancelada' THEN price ELSE 0 END) AS revenue
      FROM bookings ${whereSql}`;
    const [countRes, statsRes, res] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) AS n FROM bookings ${whereSql}`).bind(...params).first(),
      env.DB.prepare(statsSql).bind(...params).first(),
      env.DB.prepare(`SELECT * FROM bookings ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
        .bind(...params, limit, offset).all()
    ]);
    return json(
      {
        bookings: (res.results || []).map(mapBookingRow),
        total: Number(countRes?.n || 0),
        limit,
        offset,
        stats: {
          total: Number(statsRes?.total || 0),
          confirmed: Number(statsRes?.confirmed || 0),
          completed: Number(statsRes?.completed || 0),
          cancelled: Number(statsRes?.cancelled || 0),
          revenue: Number(statsRes?.revenue || 0)
        }
      },
      200,
      env
    );
  }

  const bookingMatch = path.match(/^\/api\/bookings\/([^/]+)$/);
  if (bookingMatch && request.method === "PATCH") {
    const id = decodeURIComponent(bookingMatch[1]);
    const body = await request.json().catch(() => ({}));
    const existing = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Cita no encontrada" }, 404, env);

    const allowed = ["confirmada", "completada", "cancelada"];
    if (body?.status !== undefined && !allowed.includes(body.status)) {
      return json({ error: "Estado inválido" }, 400, env);
    }
    const newStatus = body?.status ?? existing.status;
    const newDate = body?.date !== undefined ? String(body.date).trim() : existing.booking_date;
    const newTime = body?.time !== undefined ? String(body.time).trim() : existing.booking_time;
    let newBarberId = body?.barberId !== undefined ? String(body.barberId).trim() : existing.barber_id;
    let newBarberName = existing.barber_name;
    const newNotes = body?.notes !== undefined ? String(body.notes).trim().slice(0, 600) : (existing.notes || "");
    if (newBarberId === "cualquiera") {
      return json({ error: "Selecciona un barbero real para la cita" }, 400, env);
    }
    const rescheduling =
      newDate !== existing.booking_date || newTime !== existing.booking_time || newBarberId !== existing.barber_id;

    if (rescheduling) {
      if (!isValidDateStr(newDate) || !isValidTimeStr(newTime)) {
        return json({ error: "Fecha u hora inválida" }, 400, env);
      }
      if (newBarberId !== existing.barber_id) {
        const barber = await env.DB.prepare(
          "SELECT * FROM barbers WHERE id = ? AND is_active = 1 AND id != 'cualquiera'"
        ).bind(newBarberId).first();
        if (!barber) return json({ error: "Barbero no disponible" }, 400, env);
        newBarberName = barber.name;
      }
      if (newStatus !== "cancelada") {
        const settings = await loadSettingsMap(env);
        const slotError = await validateBookingSlot({
          env, settings, date: newDate, time: newTime, duration: Number(existing.duration), barberId: newBarberId
        });
        if (slotError) return json({ error: slotError.error }, slotError.status, env);
        const conflict = await hasBookingConflict(env, {
          date: newDate, time: newTime, duration: Number(existing.duration), barberId: newBarberId, excludeId: id
        });
        if (conflict) return json({ error: "Ese horario ya está ocupado por otra cita." }, 409, env);
      }
    }

    await env.DB.prepare(
      `UPDATE bookings
       SET status = ?, booking_date = ?, booking_time = ?, barber_id = ?, barber_name = ?, notes = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    ).bind(newStatus, newDate, newTime, newBarberId, newBarberName, newNotes, id).run();

    const updated = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first();

    try {
      if (newStatus === "cancelada") {
        await env.DB.prepare(
          "UPDATE reminders SET status = 'cancelled', detail = 'Reserva cancelada' WHERE booking_id = ? AND status IN ('pending', 'ready', 'failed')"
        ).bind(id).run();
      } else if (newStatus === "completada") {
        await env.DB.prepare(
          "UPDATE reminders SET status = 'cancelled', detail = 'Reserva completada' WHERE booking_id = ? AND type = 'appointment' AND status IN ('pending', 'ready')"
        ).bind(id).run();
      } else {
        if (rescheduling) {
          await env.DB.prepare(
            `UPDATE reminders SET status = 'pending', attempts = 0, sent_at = NULL, detail = ''
             WHERE booking_id = ? AND type = 'appointment'`
          ).bind(id).run();
        }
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
    const rawBody = await request.json();
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return json({ error: "Datos de configuración inválidos" }, 400, env);
    }
    const body = { ...rawBody };
    const scheduleTouched = ["open_hour", "close_hour", "slot_interval_minutes", "closed_days_json"]
      .some((k) => k in body);
    if (scheduleTouched) {
      if ("open_hour" in body) {
        const n = Number(body.open_hour);
        if (!Number.isFinite(n) || n < 0 || n > 23) return json({ error: "Hora de apertura inválida (0-23)" }, 400, env);
        body.open_hour = String(Math.round(n));
      }
      if ("close_hour" in body) {
        const n = Number(body.close_hour);
        if (!Number.isFinite(n) || n < 1 || n > 24) return json({ error: "Hora de cierre inválida (1-24)" }, 400, env);
        body.close_hour = String(Math.round(n));
      }
      if ("open_hour" in body && "close_hour" in body && Number(body.close_hour) <= Number(body.open_hour)) {
        return json({ error: "La hora de cierre debe ser posterior a la de apertura" }, 400, env);
      }
      if ("slot_interval_minutes" in body) {
        const n = Number(body.slot_interval_minutes);
        if (!Number.isFinite(n) || n < 15 || n > 240) return json({ error: "El intervalo entre cortes debe estar entre 15 y 240 minutos" }, 400, env);
        body.slot_interval_minutes = String(Math.round(n));
      }
      if ("closed_days_json" in body) {
        let days;
        try { days = JSON.parse(String(body.closed_days_json)); } catch (_) { days = null; }
        if (!Array.isArray(days)) return json({ error: "Días cerrados inválidos" }, 400, env);
        const clean = [...new Set(days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
        if (clean.length >= 7) return json({ error: "Debe haber al menos un día de trabajo" }, 400, env);
        body.closed_days_json = JSON.stringify(clean);
      }
      // Recalcular la etiqueta pública del horario con los datos finales
      // (mezclando lo ya guardado en D1) para que la página nunca muestre
      // un horario distinto al configurado en el panel.
      const existing = await loadSettingsMap(env);
      const finalOpen = "open_hour" in body ? Number(body.open_hour) : parseSettingNumber(existing, "open_hour", 10);
      const finalClose = "close_hour" in body ? Number(body.close_hour) : parseSettingNumber(existing, "close_hour", 21);
      const finalClosed = "closed_days_json" in body ? parseClosedDays({ closed_days_json: body.closed_days_json }) : parseClosedDays(existing);
      // Sin días cerrados definidos en D1 se usa el valor por defecto del sitio (lunes).
      const closedForLabel = finalClosed.length || existing.closed_days_json !== undefined ? finalClosed : [1];
      body.hours_label = buildHoursLabel(finalOpen, finalClose, closedForLabel);
    }
    // Los secretos y las fotos no se guardan desde este endpoint.
    const blockedKey = (k) => k === "waha_api_key" || k.startsWith("barber_image_");
    const stmts = Object.entries(body)
      .filter(([k]) => !blockedKey(String(k)))
      .map(([k, v]) =>
        env.DB.prepare(
          `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
        ).bind(String(k), typeof v === "string" ? v : JSON.stringify(v))
      );
    if (stmts.length) await env.DB.batch(stmts);
    const keys = Object.keys(body);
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

  async function saveBarberImage(env, id, imageData, imageUrl, existingImage = "") {
    // Las fotos nuevas se guardan en media (R2 si está configurado; si no, tabla media de D1).
    if (imageData && /^data:image\/(webp|jpeg|png);base64,/i.test(imageData)) {
      return await storeBarberImage(env, id, imageData);
    }
    if (imageData === "") {
      await clearBarberImage(env, id);
      return imageUrl;
    }
    const isCurrentMedia = imageUrl && (
      imageUrl.startsWith(`/media/barber/${encodeURIComponent(id)}`) ||
      imageUrl.startsWith(`/media/barbers/${id}-`)
    );
    if (imageUrl && !isCurrentMedia) {
      await clearBarberImage(env, id);
      return imageUrl;
    }
    return imageUrl || existingImage;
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
    const finalImage = await saveBarberImage(env, id, input.imageData, input.image, existing.image);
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
    await clearBarberImage(env, id);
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
    return json(
      {
        ok: d1 === "ok" && wa.state === "working",
        d1,
        whatsapp: wa,
        backup: {
          lastBackupAt: settings.last_backup_at || "",
          lastAutoBackup: settings.last_auto_backup || ""
        }
      },
      200,
      env
    );
  }

  // ── Respaldos y exportación ────────────────────────────────
  if (path === "/api/backup" && request.method === "GET") {
    const backup = await buildBackup(env);
    return json(backup, 200, env);
  }

  if (path === "/api/backup/csv" && request.method === "GET") {
    const csv = await bookingsCsv(env);
    return new Response(csv, {
      status: 200,
      headers: {
        ...corsHeaders(env),
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="barberking-citas-${isoUtc(new Date()).slice(0, 10)}.csv"`
      }
    });
  }

  if (path === "/api/backup/snapshot" && request.method === "POST") {
    const snap = await createSnapshot(env, "manual");
    return json({ ok: true, createdAt: snap.createdAt, sizeBytes: snap.sizeBytes }, 200, env);
  }

  if (path === "/api/maintenance/run" && request.method === "POST") {
    const summary = await runMaintenance(env);
    return json({ ok: true, summary }, 200, env);
  }

  // ── Bloqueos de agenda / vacaciones ────────────────────────
  if (path === "/api/time-off" && request.method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM time_off ORDER BY start_date ASC, start_time ASC LIMIT 300").all();
    return json({ blocks: (res.results || []).map(mapTimeOffRow) }, 200, env);
  }

  if (path === "/api/time-off" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const allDay = !(body?.allDay === false || body?.allDay === 0 || body?.allDay === "0" || body?.allDay === "false");
    const startDate = String(body?.startDate || "").trim();
    const endDate = String(body?.endDate || startDate).trim() || startDate;
    if (!isValidDateStr(startDate) || !isValidDateStr(endDate)) {
      return json({ error: "Fechas inválidas para el bloqueo" }, 400, env);
    }
    if (startDate > endDate) {
      return json({ error: "La fecha final debe ser igual o posterior a la inicial" }, 400, env);
    }
    let startTime = "";
    let endTime = "";
    if (!allDay) {
      startTime = String(body?.startTime || "").trim();
      endTime = String(body?.endTime || "").trim();
      if (!isValidTimeStr(startTime) || !isValidTimeStr(endTime)) {
        return json({ error: "Indica hora de inicio y fin válidas" }, 400, env);
      }
      if (startTime >= endTime) {
        return json({ error: "La hora final debe ser posterior a la inicial" }, 400, env);
      }
    }
    const rawBarber = String(body?.barberId || "*").trim();
    const barberId = !rawBarber || rawBarber === "all" ? "*" : rawBarber.slice(0, 80);
    if (barberId !== "*") {
      const barber = await env.DB.prepare("SELECT id FROM barbers WHERE id = ?").bind(barberId).first();
      if (!barber) return json({ error: "Barbero no encontrado" }, 400, env);
    }
    const id = crypto.randomUUID();
    const reason = String(body?.reason || "").trim().slice(0, 200);
    await env.DB.prepare(
      `INSERT INTO time_off (id, barber_id, start_date, end_date, start_time, end_time, all_day, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, barberId, startDate, endDate, startTime, endTime, allDay ? 1 : 0, reason).run();
    const row = await env.DB.prepare("SELECT * FROM time_off WHERE id = ?").bind(id).first();
    return json({ ok: true, block: mapTimeOffRow(row) }, 200, env);
  }

  const timeOffMatch = path.match(/^\/api\/time-off\/([^/]+)$/);
  if (timeOffMatch && request.method === "DELETE") {
    await env.DB.prepare("DELETE FROM time_off WHERE id = ?").bind(decodeURIComponent(timeOffMatch[1])).run();
    return json({ ok: true }, 200, env);
  }

  // ── Clientes (CRM) ─────────────────────────────────────────
  if (path === "/api/clients" && request.method === "GET") {
    const url = new URL(request.url);
    const clamp = (v, min, max, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
    };
    const limit = clamp(url.searchParams.get("limit"), 1, 500, 200);
    const offset = clamp(url.searchParams.get("offset"), 0, 1000000, 0);
    const search = (url.searchParams.get("search") || "").trim().slice(0, 80);
    const whereSql = search ? "WHERE (c.name LIKE ? OR c.email LIKE ? OR c.id LIKE ?)" : "";
    const like = `%${search}%`;
    const filterParams = search ? [like, like, like] : [];
    const statsJoin = `
      LEFT JOIN (
        SELECT client_phone,
               COUNT(*) AS total_bookings,
               SUM(CASE WHEN status = 'completada' THEN 1 ELSE 0 END) AS completed_bookings,
               SUM(CASE WHEN status = 'cancelada' THEN 1 ELSE 0 END) AS cancelled_bookings,
               SUM(CASE WHEN status = 'completada' THEN price ELSE 0 END) AS total_spent,
               MAX(CASE WHEN status = 'completada' THEN booking_date ELSE NULL END) AS last_visit,
               MIN(booking_date) AS first_visit,
               MAX(booking_date) AS last_booking_date
        FROM bookings
        GROUP BY client_phone
      ) s ON s.client_phone = c.id`;
    const [countRes, rowsRes] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) AS n FROM clients c ${whereSql}`).bind(...filterParams).first(),
      env.DB.prepare(
        `SELECT c.*,
                COALESCE(s.total_bookings, 0) AS total_bookings,
                COALESCE(s.completed_bookings, 0) AS completed_bookings,
                COALESCE(s.cancelled_bookings, 0) AS cancelled_bookings,
                COALESCE(s.total_spent, 0) AS total_spent,
                s.last_visit, s.first_visit, s.last_booking_date
         FROM clients c ${statsJoin} ${whereSql}
         ORDER BY COALESCE(s.last_booking_date, '') DESC, c.updated_at DESC
         LIMIT ? OFFSET ?`
      ).bind(...filterParams, limit, offset).all()
    ]);
    return json(
      { clients: (rowsRes.results || []).map(mapClientRow), total: Number(countRes?.n || 0), limit, offset },
      200,
      env
    );
  }

  const clientBookingsMatch = path.match(/^\/api\/clients\/([^/]+)\/bookings$/);
  if (clientBookingsMatch && request.method === "GET") {
    const phone = decodeURIComponent(clientBookingsMatch[1]);
    const res = await env.DB.prepare(
      "SELECT * FROM bookings WHERE client_phone = ? ORDER BY booking_date DESC, booking_time DESC LIMIT 200"
    ).bind(phone).all();
    return json({ bookings: (res.results || []).map(mapBookingRow) }, 200, env);
  }

  const clientMatch = path.match(/^\/api\/clients\/([^/]+)$/);
  if (clientMatch && request.method === "PATCH") {
    const id = decodeURIComponent(clientMatch[1]);
    const existing = await env.DB.prepare("SELECT * FROM clients WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Cliente no encontrado" }, 404, env);
    const body = await request.json().catch(() => ({}));
    const name = body?.name !== undefined ? String(body.name).trim().slice(0, 120) : existing.name;
    const email = body?.email !== undefined ? String(body.email).trim().slice(0, 160) : existing.email;
    const birthday = body?.birthday !== undefined ? String(body.birthday).trim() : (existing.birthday || "");
    const notes = body?.notes !== undefined ? String(body.notes).trim().slice(0, 1500) : (existing.notes || "");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: "Correo electrónico inválido" }, 400, env);
    }
    if (birthday && !isValidDateStr(birthday)) {
      return json({ error: "Fecha de cumpleaños inválida (usa AAAA-MM-DD)" }, 400, env);
    }
    await env.DB.prepare(
      "UPDATE clients SET name = ?, email = ?, birthday = ?, notes = ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(name, email, birthday, notes, id).run();
    return json({ ok: true }, 200, env);
  }

  if (clientMatch && request.method === "DELETE") {
    const id = decodeURIComponent(clientMatch[1]);
    await env.DB.prepare("DELETE FROM clients WHERE id = ?").bind(id).run();
    return json({ ok: true }, 200, env);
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
      ["citas", "bookings"],
      ["clientes", "clients"],
      ["limites", "rate_limit_events"]
    ]) {
      const res = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first();
      counts[label] = Number(res?.n || 0);
      await env.DB.prepare(`DELETE FROM ${table}`).run();
    }
    return json(
      { ok: true, deleted: counts, kept: ["barbers", "services", "settings", "time_off", "backups"] },
      200,
      env
    );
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
