/**
 * ============================================================
 *  BARBERKING — CLOUDFLARE WORKER API (CONECTADO A D1)
 * ============================================================
 *  Rutas:
 *    GET    /api/health
 *    GET    /api/catalog
 *    GET    /api/availability?date=YYYY-MM-DD
 *    POST   /api/bookings
 *    GET    /api/bookings            (requiere header x-admin-pin)
 *    PATCH  /api/bookings/:id        (requiere header x-admin-pin)
 *    DELETE /api/bookings/:id        (requiere header x-admin-pin)
 *    GET    /api/settings            (requiere header x-admin-pin)
 *    PUT    /api/settings            (requiere header x-admin-pin)
 */

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGINS || "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-admin-pin",
    "Content-Type": "application/json; charset=utf-8"
  };
}

function json(data, status, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(env)
  });
}

function cleanDigits(v) {
  return String(v || "").replace(/\D+/g, "");
}

function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

function isAdmin(request, env) {
  const expected = env.ADMIN_PIN || "barberking2026";
  return request.headers.get("x-admin-pin") === expected;
}

function mapBookingRow(row) {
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

function buildBookingMessageTexts(booking, env, settings = {}) {
  const brand = settings.brand_name || env.BRAND_NAME || "BarberKing";
  const subtitle = settings.brand_subtitle || "Escobar";
  const currency = settings.currency || env.CURRENCY || "$";
  const address = settings.address || env.SHOP_ADDRESS || "";
  const city = settings.city || env.SHOP_CITY || "";
  const ownerWa = cleanDigits(settings.owner_whatsapp || env.OWNER_WHATSAPP || "18095550199");
  const brandLine = subtitle ? `*${brand.toUpperCase()} · ${String(subtitle).toUpperCase()}*` : `*${brand.toUpperCase()}*`;
  const fullDate = formatDateEsFull(booking.date);
  const time12 = formatTime12(booking.time);
  const fullAddress = [address, city].filter(Boolean).join(", ");
  const rawLat = settings.map_lat ?? env.MAP_LAT ?? "";
  const rawLng = settings.map_lng ?? env.MAP_LNG ?? "";
  const hasCoords = String(rawLat).trim() !== "" && String(rawLng).trim() !== "" &&
    Number.isFinite(Number(rawLat)) && Number.isFinite(Number(rawLng));
  const mapUrl = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${Number(rawLat)},${Number(rawLng)}`
    : fullAddress
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`
      : "";

  const ownerMsg = [
    `💈 ${brandLine}`,
    `🔔 *NUEVA CITA AGENDADA*`,
    ``,
    `🎟️ Código: *${booking.code}*`,
    `👤 Cliente: *${booking.clientName}*`,
    `📱 WhatsApp: +${booking.clientPhone}`,
    `✉️ Correo: ${booking.clientEmail}`,
    ``,
    `✂️ Servicio: *${booking.serviceName}* (${booking.duration} min)`,
    `💈 Maestro: ${booking.barberName}`,
    `📅 Fecha: *${fullDate}*`,
    `⏰ Hora: *${time12}*`,
    `💰 Total: *${currency}${booking.price}*`,
    booking.notes ? `📝 Notas: ${booking.notes}` : null
  ].filter((line) => line !== null).join("\n");

  const clientMsg = [
    `💈 ${brandLine}`,
    `✅ *¡Tu cita está confirmada!*`,
    ``,
    `Hola *${booking.clientName}*, este es tu pase VIP:`,
    ``,
    `🎟️ Código: *${booking.code}*`,
    `✂️ Servicio: *${booking.serviceName}* (${booking.duration} min)`,
    `💈 Maestro: ${booking.barberName}`,
    `📅 Fecha: *${fullDate}*`,
    `⏰ Hora: *${time12}*`,
    `💰 Total: *${currency}${booking.price}*`,
    fullAddress ? `📍 Dirección: ${fullAddress}` : null,
    mapUrl ? `🗺️ Cómo llegar: ${mapUrl}` : null,
    booking.notes ? `📝 Notas: ${booking.notes}` : null,
    ``,
    `Muestra tu código al llegar. ¡Te esperamos!`
  ].filter((line) => line !== null).join("\n");

  return { brand, currency, address, ownerWa, ownerMsg, clientMsg };
}

function buildWhatsAppLinks(booking, env, settings = {}) {
  const texts = buildBookingMessageTexts(booking, env, settings);
  return {
    owner: `https://wa.me/${texts.ownerWa}?text=${encodeURIComponent(texts.ownerMsg)}`,
    client: `https://wa.me/${cleanDigits(booking.clientPhone)}?text=${encodeURIComponent(texts.clientMsg)}`
  };
}

const PUBLIC_SETTING_KEYS = new Set([
  "brand_name", "tagline", "address", "city", "map_lat", "map_lng", "hours_label", "currency", "currency_code",
  "owner_name", "owner_whatsapp", "owner_email", "open_hour", "close_hour",
  "slot_interval_minutes", "closed_days_json"
]);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function emailJsBaseReady(settings) {
  return Boolean(
    parseSettingBool(settings, "emailjs_enabled") &&
    settings.emailjs_public_key &&
    settings.emailjs_service_id
  );
}

async function sendEmailJs(settings, templateId, templateParams) {
  if (!templateId) throw new Error("Falta Template ID");
  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: settings.emailjs_service_id,
      template_id: templateId,
      user_id: settings.emailjs_public_key,
      template_params: templateParams
    })
  });
  if (!res.ok) {
    let detail = "";
    try { detail = await res.text(); } catch (_) {}
    throw new Error(`HTTP ${res.status}${detail ? " " + detail.slice(0, 160) : ""}`);
  }
}

/* ============================================================
 *  WHATSAPP AUTOMÁTICO (WAHA — WhatsApp HTTP API)
 * ============================================================ */

function getWahaConfig(env, settings = {}) {
  const url = String(env.WAHA_URL || settings.waha_url || "").trim().replace(/\/+$/, "");
  const session = String(env.WAHA_SESSION || settings.waha_session || "").trim();
  const apiKey = String(env.WAHA_API_KEY || settings.waha_api_key || "").trim();
  const disabled =
    settings.waha_enabled !== undefined &&
    settings.waha_enabled !== "" &&
    !parseSettingBool(settings, "waha_enabled");
  return { url, session, apiKey, ready: Boolean(!disabled && url && session) };
}

function wahaChatId(phone) {
  const digits = cleanDigits(phone);
  return digits ? `${digits}@c.us` : "";
}

async function sendWahaText({ env, settings = {}, toPhone, text }) {
  const cfg = getWahaConfig(env, settings);
  if (!cfg.ready) throw new Error("WAHA no está configurado (faltan WAHA_URL / WAHA_SESSION)");
  const chatId = wahaChatId(toPhone);
  if (!chatId) throw new Error("Teléfono destino inválido para WAHA");
  const res = await fetch(`${cfg.url}/api/sendText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cfg.apiKey ? { "X-Api-Key": cfg.apiKey } : {})
    },
    body: JSON.stringify({ session: cfg.session, chatId, text: String(text || "") })
  });
  const raw = await res.text().catch(() => "");
  let payload = null;
  try { payload = JSON.parse(raw); } catch (_) {}
  if (!res.ok) {
    const detail =
      payload && (payload.message || payload.error)
        ? String(payload.message || payload.error)
        : raw.slice(0, 140);
    throw new Error(`WAHA HTTP ${res.status}${detail ? ": " + detail.slice(0, 160) : ""}`);
  }
  return { provider: "WAHA", detail: `Enviado por WhatsApp a +${cleanDigits(toPhone)} (WAHA)` };
}

function buildBookingEmailHtml({ brand, title, subtitle, booking, recipientRole, currency, address, ownerWa, customBody }) {
  const isOwner = recipientRole === "owner";
  const greeting = customBody
    ? `<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#e5e0d6;">${escapeHtml(customBody).replace(/\n/g, "<br/>")}</p>`
    : isOwner
      ? `<p style="margin:0 0 18px;font-size:15px;color:#e5e0d6;">Nueva reserva recibida de <strong>${escapeHtml(booking.clientName)}</strong>.</p>`
      : `<p style="margin:0 0 18px;font-size:15px;color:#e5e0d6;">Hola <strong>${escapeHtml(booking.clientName)}</strong>, tu espacio en ${escapeHtml(brand)} está asegurado.</p>`;

  const waUrl = isOwner
    ? `https://wa.me/${cleanDigits(booking.clientPhone)}`
    : `https://wa.me/${cleanDigits(ownerWa)}`;
  const waLabel = isOwner ? "Contactar al cliente por WhatsApp" : "Escribir a la barbería por WhatsApp";

  return `<!DOCTYPE html>
<html lang="es">
<body style="margin:0;padding:24px;background:#060607;font-family:Arial,Helvetica,sans-serif;color:#f7f5f0;">
  <table width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#0e0e12;border:1px solid #e2be6c55;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:26px 28px;background:linear-gradient(135deg,#17140d,#0e0e12);border-bottom:1px solid #26221a;">
        <div style="font-size:11px;letter-spacing:3px;color:#e2be6c;text-transform:uppercase;font-weight:bold;">${escapeHtml(brand)}</div>
        <h1 style="margin:8px 0 4px;font-size:22px;color:#f7f5f0;">${escapeHtml(title)}</h1>
        <p style="margin:0;font-size:13px;color:#a8a39a;">${escapeHtml(subtitle)}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        ${greeting}
        <div style="background:#070709;border:1px solid #e2be6c66;border-radius:14px;padding:16px;margin-bottom:20px;">
          <div style="font-size:10px;color:#e2be6c;letter-spacing:2.5px;">CÓDIGO DE PASE VIP</div>
          <div style="font-size:24px;font-weight:bold;letter-spacing:2px;margin-top:4px;color:#f4dca0;">${escapeHtml(booking.code)}</div>
        </div>
        <table width="100%" cellspacing="0" cellpadding="9" style="font-size:14px;border-collapse:collapse;">
          <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Servicio</td><td align="right" style="color:#f7f5f0;"><strong>${escapeHtml(booking.serviceName)}</strong> (${Number(booking.duration)} min)</td></tr>
          <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Maestro</td><td align="right" style="color:#f7f5f0;"><strong>${escapeHtml(booking.barberName)}</strong></td></tr>
          <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Fecha</td><td align="right" style="color:#f7f5f0;"><strong>${escapeHtml(formatDateEsLong(booking.date))}</strong></td></tr>
          <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Hora</td><td align="right" style="color:#f7f5f0;"><strong>${escapeHtml(formatTime12(booking.time))}</strong></td></tr>
          <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Total estimado</td><td align="right"><strong style="color:#e2be6c;">${escapeHtml(currency)}${escapeHtml(String(booking.price))}</strong></td></tr>
          ${isOwner
            ? `<tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">WhatsApp cliente</td><td align="right" style="color:#f7f5f0;">+${escapeHtml(booking.clientPhone)}</td></tr>
               <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Correo cliente</td><td align="right" style="color:#f7f5f0;">${escapeHtml(booking.clientEmail)}</td></tr>`
            : `<tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Dirección</td><td align="right" style="color:#f7f5f0;">${escapeHtml(address)}</td></tr>`}
          ${booking.notes ? `<tr><td style="color:#8f8a80;">Notas</td><td align="right" style="color:#f7f5f0;">${escapeHtml(booking.notes)}</td></tr>` : ""}
        </table>
        <div style="margin-top:24px;text-align:center;">
          <a href="${waUrl}" style="display:inline-block;padding:12px 24px;background:#e2be6c;color:#0d0a04;font-weight:bold;text-decoration:none;border-radius:999px;font-size:13px;">${waLabel}</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;text-align:center;font-size:11px;color:#6e6a62;border-top:1px solid #1f1e24;">
        Mensaje automático enviado por ${escapeHtml(brand)}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function resendSenderAddress(env) {
  const raw = String(env.EMAIL_FROM || "").trim();
  if (!raw) return "";
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).trim();
}

// Resend solo puede enviar a cualquier destinatario si el remitente es de un dominio verificado.
function resendHasVerifiedDomain(env) {
  const sender = resendSenderAddress(env);
  return Boolean(env.RESEND_API_KEY && sender && !/@resend\.dev$/i.test(sender));
}

function getAutoEmailProvider(env, settings = {}) {
  // 1) Resend con dominio verificado (EMAIL_FROM de un dominio propio).
  if (resendHasVerifiedDomain(env)) return "resend";
  // 2) Gmail gratis con Google Apps Script (EMAIL_WEBHOOK_URL) o Brevo.
  if (env.EMAIL_WEBHOOK_URL || settings.email_webhook_url) return "webhook";
  if (env.BREVO_API_KEY) return "brevo";
  // 3) EmailJS configurado en el panel.
  if (emailJsBaseReady(settings)) return "emailjs";
  // 4) Último recurso: Resend en modo prueba (onboarding@resend.dev solo envía al correo dueño).
  if (env.RESEND_API_KEY) return "resend";
  return null;
}

async function sendAutoEmail({ env, settings = {}, to, toName, subject, html, text, emailJsTemplateId, emailJsParams }) {
  const brand = settings.brand_name || env.BRAND_NAME || "BarberKing";
  const fromEmail = env.EMAIL_FROM || settings.owner_email || env.OWNER_EMAIL || "onboarding@resend.dev";
  const provider = getAutoEmailProvider(env, settings);

  if (!provider) {
    throw new Error("Falta configurar EMAIL_WEBHOOK_URL (Gmail gratis con Apps Script), EMAILJS o un dominio verificado en RESEND");
  }

  if (provider === "resend") {
    const resendFrom = env.EMAIL_FROM || "onboarding@resend.dev";
    const fromHeader = resendFrom.includes("<") ? resendFrom : `${brand} <${resendFrom}>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromHeader,
        to: [to],
        subject,
        html,
        text
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const testingHint = resendHasVerifiedDomain(env)
        ? ""
        : " (Resend en modo prueba solo envía al correo dueño: usa Gmail/Apps Script o verifica un dominio y define EMAIL_FROM)";
      throw new Error(`Resend HTTP ${res.status}${errText ? ": " + errText.slice(0, 140) : ""}${testingHint}`);
    }
    return { provider: "Resend", detail: `Enviado automáticamente a ${to}` };
  }

  if (provider === "brevo") {
    const senderEmail = fromEmail.includes("<") ? (fromEmail.match(/<([^>]+)>/)?.[1] || fromEmail) : fromEmail;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": env.BREVO_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sender: { name: brand, email: senderEmail },
        to: [{ email: to, name: toName || to }],
        subject,
        htmlContent: html,
        textContent: text
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Brevo HTTP ${res.status}${errText ? ": " + errText.slice(0, 140) : ""}`);
    }
    return { provider: "Brevo", detail: `Enviado automáticamente a ${to}` };
  }

  if (provider === "webhook") {
    const hookUrl = env.EMAIL_WEBHOOK_URL || settings.email_webhook_url;
    const res = await fetch(hookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, toName, subject, html, text, brand, token: env.EMAIL_WEBHOOK_TOKEN || "" })
    });
    const raw = await res.text().catch(() => "");
    let payload = null;
    try { payload = JSON.parse(raw); } catch (_) {}
    if (!res.ok) {
      throw new Error(`Gmail/Webhook HTTP ${res.status}${raw ? ": " + raw.slice(0, 140) : ""}`);
    }
    if (payload && payload.ok === false) {
      throw new Error(`Gmail/Webhook: ${String(payload.error || "Error desconocido").slice(0, 160)}`);
    }
    if (!payload && /<html/i.test(raw)) {
      throw new Error("Gmail/Webhook: Google devolvió una página de inicio de sesión. Vuelve a implementar la app con acceso «Cualquier usuario».");
    }
    return { provider: "Gmail/Webhook", detail: `Enviado automáticamente a ${to}` };
  }

  await sendEmailJs(settings, emailJsTemplateId, emailJsParams);
  return { provider: "EmailJS", detail: `Enviado automáticamente a ${to}` };
}

/* ============================================================
 *  RECORDATORIOS AUTOMÁTICOS (cron del Worker + tabla reminders)
 * ============================================================ */

const REMINDER_DEFAULT_SETTINGS = {
  reminder_appointment_enabled: "1",
  reminder_lead_minutes: "0",
  reminder_haircut_enabled: "1",
  reminder_haircut_days: "21",
  reminder_haircut_hour: "10",
  timezone_offset_minutes: "-240"
};

const ES_WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const ES_MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function isoUtc(date) {
  return date.toISOString().slice(0, 19) + "Z";
}

function parseSettingBool(map, key) {
  const v = String(map[key] ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

function parseSettingNumber(map, key, fallback) {
  const n = Number(map[key]);
  return Number.isFinite(n) ? n : fallback;
}

function shopOffsetMinutes(settings) {
  return Math.max(-720, Math.min(840, Math.round(parseSettingNumber(settings, "timezone_offset_minutes", -240))));
}

// Fecha/hora local de la barbería (YYYY-MM-DD, HH:MM) -> ISO UTC (YYYY-MM-DDTHH:MM:SSZ)
function localToUtcIso(dateStr, timeStr, offsetMinutes) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const [hh, mm] = String(timeStr || "00:00").split(":").map(Number);
  const utcMs = Date.UTC(y || 1970, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0) - offsetMinutes * 60000;
  return isoUtc(new Date(utcMs));
}

function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const dt = new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + Math.round(Number(days) || 0));
  return dt.toISOString().slice(0, 10);
}

function formatDateEsLong(dateStr) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  if (!y || !m || !d) return String(dateStr || "");
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return `${ES_WEEKDAYS[dt.getUTCDay()]} ${d} de ${ES_MONTHS[m - 1]}`;
}

function formatDateEsFull(dateStr) {
  const [y] = String(dateStr || "").split("-").map(Number);
  const long = formatDateEsLong(dateStr);
  return y ? `${long} de ${y}` : long;
}

function formatTime12(hhmm) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return `${(h || 0) % 12 || 12}:${pad2(m || 0)} ${(h || 0) >= 12 ? "PM" : "AM"}`;
}

async function loadSettingsMap(env) {
  const res = await env.DB.prepare("SELECT key, value FROM settings").all();
  const map = { ...REMINDER_DEFAULT_SETTINGS };
  for (const row of res.results || []) map[row.key] = row.value;
  return map;
}

function reminderSettingsView(settings) {
  return {
    appointmentEnabled: parseSettingBool(settings, "reminder_appointment_enabled"),
    leadMinutes: Math.max(0, Math.round(parseSettingNumber(settings, "reminder_lead_minutes", 0))),
    haircutEnabled: parseSettingBool(settings, "reminder_haircut_enabled"),
    haircutDays: Math.max(1, Math.round(parseSettingNumber(settings, "reminder_haircut_days", 21))),
    haircutHour: Math.min(23, Math.max(0, Math.round(parseSettingNumber(settings, "reminder_haircut_hour", 10)))),
    timezoneOffsetMinutes: shopOffsetMinutes(settings)
  };
}

function computeReminderDueAt(bookingRow, type, settings) {
  const offset = shopOffsetMinutes(settings);
  if (type === "appointment") {
    const leadMin = Math.max(0, Math.round(parseSettingNumber(settings, "reminder_lead_minutes", 0)));
    const baseMs = Date.parse(localToUtcIso(bookingRow.booking_date, bookingRow.booking_time, offset));
    return isoUtc(new Date(baseMs - leadMin * 60000));
  }
  const days = Math.max(1, Math.round(parseSettingNumber(settings, "reminder_haircut_days", 21)));
  const hour = Math.min(23, Math.max(0, Math.round(parseSettingNumber(settings, "reminder_haircut_hour", 10))));
  const nextDate = addDaysToDateStr(bookingRow.booking_date, days);
  return localToUtcIso(nextDate, `${pad2(hour)}:00`, offset);
}

function buildReminderMessage(booking, reminderType, settings, env) {
  const brand = settings.brand_name || env.BRAND_NAME || "BarberKing";
  const lead = Math.max(0, Math.round(parseSettingNumber(settings, "reminder_lead_minutes", 0)));
  const haircutDays = Math.max(1, Math.round(parseSettingNumber(settings, "reminder_haircut_days", 21)));
  const siteUrl = String(env.PUBLIC_SITE_URL || "https://barberking.bqto.workers.dev").replace(/\/+$/, "");
  const dateLabel = formatDateEsLong(booking.booking_date);
  const timeLabel = formatTime12(booking.booking_time);

  if (reminderType === "appointment") {
    if (lead > 0) {
      const when = lead >= 60 && lead % 60 === 0
        ? `${lead / 60} hora${lead > 60 ? "s" : ""}`
        : `${lead} minutos`;
      return {
        subject: `Recordatorio de tu cita en ${brand}`,
        message: `Hola ${booking.client_name}, te recordamos tu cita en ${brand} en ${when} (${dateLabel} a las ${timeLabel}) para ${booking.service_name} con ${booking.barber_name}. Código: ${booking.code}.`,
        typeLabel: "Recordatorio de cita"
      };
    }
    return {
      subject: `Ya es tu turno en ${brand}`,
      message: `Hola ${booking.client_name}, ya es tu turno en ${brand} para ${booking.service_name} con ${booking.barber_name}. Te esperamos. Código: ${booking.code}.`,
      typeLabel: "Recordatorio de cita"
    };
  }

  return {
    subject: `Es hora de renovar tu corte en ${brand}`,
    message: `Hola ${booking.client_name}, ya pasaron ${haircutDays} días desde tu última visita a ${brand} y es hora de renovar tu corte. Reserva tu próxima cita aquí: ${siteUrl}/#agendar`,
    typeLabel: "Próximo corte"
  };
}

async function upsertRemindersForBooking(env, bookingRow, settings) {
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
}

const REMINDER_DISABLED_DETAIL = "Recordatorio desactivado en ajustes";

const REMINDER_CONFIGS = [
  { type: "appointment", flag: "reminder_appointment_enabled", graceMs: 30 * 60000 },
  { type: "haircut", flag: "reminder_haircut_enabled", graceMs: 48 * 3600000 }
];

// Crea los recordatorios que falten, recalcula fechas si cambiaron los ajustes,
// cancela los tipos desactivados y reactiva los que se vuelvan a activar.
async function reconcileReminders(env, settings, nowMs) {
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
      // Si la cita ya se completó, el aviso de "ya es tu turno" no hace falta.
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
      // No crear recordatorios atrasados de reservas antiguas.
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

async function processReminders(env) {
  const now = new Date();
  const nowMs = now.getTime();
  const nowIso = isoUtc(now);
  const settings = await loadSettingsMap(env);
  const summary = { checked: 0, sent: 0, ready: 0, failed: 0, cancelled: 0, expired: 0 };

  await reconcileReminders(env, settings, nowMs);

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
    "SELECT * FROM reminders WHERE status IN ('pending', 'ready') AND due_at <= ? ORDER BY due_at ASC LIMIT 100"
  ).bind(nowIso).all();

  for (const rem of dueRes.results || []) {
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

    const msg = buildReminderMessage(booking, rem.type, settings, env);
    const channels = [];
    const errors = [];

    if (wahaReady) {
      try {
        await sendWahaText({
          env,
          settings,
          toPhone: booking.client_phone,
          text: msg.message
        });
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
        "UPDATE reminders SET status = 'sent', channel = ?, sent_at = datetime('now'), attempts = attempts + 1, detail = ? WHERE id = ?"
      ).bind(channels.join(","), `${msg.typeLabel} enviado por ${channels.join(" + ")}`, rem.id).run();
      summary.sent++;
    } else {
      await env.DB.prepare(
        "UPDATE reminders SET status = 'failed', attempts = attempts + 1, detail = ? WHERE id = ?"
      ).bind(errors.join(" | ").slice(0, 500) || "No se pudo enviar el recordatorio", rem.id).run();
      summary.failed++;
    }
  }
  return summary;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    try {
      // GET /api/health
      if (request.method === "GET" && path === "/api/health") {
        await env.DB.prepare("SELECT 1 AS ok").first();
        return json(
          {
            ok: true,
            brand: env.BRAND_NAME || "BarberKing",
            database: "cloudflare-d1"
          },
          200,
          env
        );
      }

      // GET /api/catalog
      if (request.method === "GET" && path === "/api/catalog") {
        const [servicesRes, barbersRes, settingsRes] = await Promise.all([
          env.DB.prepare("SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC").all(),
          env.DB.prepare("SELECT * FROM barbers WHERE is_active = 1 ORDER BY sort_order ASC").all(),
          env.DB.prepare("SELECT key, value FROM settings").all()
        ]);

        const settings = {};
        for (const r of settingsRes.results || []) {
          if (PUBLIC_SETTING_KEYS.has(r.key)) settings[r.key] = r.value;
        }

        return json(
          {
            settings,
            services: servicesRes.results || [],
            barbers: (barbersRes.results || []).map((b) => ({
              ...b,
              specialties: JSON.parse(b.specialties_json || "[]")
            }))
          },
          200,
          env
        );
      }

      // GET /api/availability?date=YYYY-MM-DD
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

      // POST /api/bookings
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
        const emailOwnerDetail = emailOwnerReady ? "Enviando correo automático…" : notConfiguredHint;
        const emailClientDetail = emailClientReady ? "Enviando correo automático…" : notConfiguredHint;

        const notifications = {
          whatsappOwner: wahaReady
            ? { status: "ready", detail: "Enviando por WhatsApp automático (WAHA)…" }
            : { status: "ready", detail: "Listo para enviar por WhatsApp (gratis)" },
          whatsappClient: wahaReady
            ? { status: "ready", detail: "Enviando pase por WhatsApp automático (WAHA)…" }
            : { status: "ready", detail: "Pase listo para enviar al cliente por WhatsApp" },
          emailOwner: { status: "ready", detail: emailOwnerDetail },
          emailClient: { status: "ready", detail: emailClientDetail }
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

        // Programa los recordatorios: cita a la hora y próximo corte calculado.
        try {
          await upsertRemindersForBooking(env, created, bookingSettings);
        } catch (reminderErr) {
          console.error("No se pudieron programar los recordatorios:", reminderErr);
        }

        // Correos automáticos (Resend / Brevo / Gmail Webhook / EmailJS) al dueño y al cliente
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
              .then((res) => {
                notifications.whatsappOwner = { status: "sent", detail: res.detail };
              })
              .catch((err) => {
                notifications.whatsappOwner = { status: "error", detail: err && err.message ? err.message : String(err) };
              }),
            sendWahaText({ env, settings: bookingSettings, toPhone: booking.clientPhone, text: texts.clientMsg })
              .then((res) => {
                notifications.whatsappClient = { status: "sent", detail: res.detail };
              })
              .catch((err) => {
                notifications.whatsappClient = { status: "error", detail: err && err.message ? err.message : String(err) };
              })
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
              .then((res) => {
                notifications.emailOwner = { status: "sent", detail: `${res.detail} (${res.provider})` };
              })
              .catch((err) => {
                notifications.emailOwner = { status: "error", detail: err && err.message ? err.message : String(err) };
              })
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
              .then((res) => {
                notifications.emailClient = { status: "sent", detail: `${res.detail} (${res.provider})` };
              })
              .catch((err) => {
                notifications.emailClient = { status: "error", detail: err && err.message ? err.message : String(err) };
              })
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

      // GET /api/bookings (Admin)
      if (request.method === "GET" && path === "/api/bookings") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const res = await env.DB.prepare("SELECT * FROM bookings ORDER BY created_at DESC").all();
        return json({ bookings: (res.results || []).map(mapBookingRow) }, 200, env);
      }

      // PATCH /api/bookings/:id (Admin)
      const bookingMatch = path.match(/^\/api\/bookings\/([^/]+)$/);
      if (bookingMatch && request.method === "PATCH") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const id = decodeURIComponent(bookingMatch[1]);
        const body = await request.json();
        const allowed = ["confirmada", "completada", "cancelada"];
        if (!allowed.includes(body?.status)) {
          return json({ error: "Estado inválido" }, 400, env);
        }
        await env.DB.prepare(
          "UPDATE bookings SET status = ?, updated_at = datetime('now') WHERE id = ?"
        )
          .bind(body.status, id)
          .run();
        const updated = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first();
        if (!updated) return json({ error: "Cita no encontrada" }, 404, env);
        try {
          if (body.status === "cancelada") {
            await env.DB.prepare(
              "UPDATE reminders SET status = 'cancelled', detail = 'Reserva cancelada' WHERE booking_id = ? AND status IN ('pending', 'ready', 'failed')"
            ).bind(id).run();
          } else if (body.status === "completada") {
            // El servicio ya se realizó: no avisar "ya es tu turno"; el aviso de próximo corte sigue vigente.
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

      // DELETE /api/bookings/:id (Admin)
      if (bookingMatch && request.method === "DELETE") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const id = decodeURIComponent(bookingMatch[1]);
        await env.DB.prepare("DELETE FROM reminders WHERE booking_id = ?").bind(id).run();
        await env.DB.prepare("DELETE FROM bookings WHERE id = ?").bind(id).run();
        return json({ ok: true }, 200, env);
      }

      // GET /api/settings (Admin)
      if (request.method === "GET" && path === "/api/settings") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const res = await env.DB.prepare("SELECT key, value FROM settings").all();
        const settings = {};
        for (const r of res.results || []) settings[r.key] = r.value;
        return json({ settings }, 200, env);
      }

      // PUT /api/settings (Admin)
      if (request.method === "PUT" && path === "/api/settings") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const body = await request.json();
        const stmts = Object.entries(body || {}).map(([k, v]) =>
          env.DB.prepare(
            `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
          ).bind(String(k), typeof v === "string" ? v : JSON.stringify(v))
        );
        if (stmts.length) await env.DB.batch(stmts);
        // Si cambiaron los ajustes de recordatorios, recalcular de inmediato.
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

      // GET /api/reminders (Admin)
      if (request.method === "GET" && path === "/api/reminders") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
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
          {
            reminders,
            reminderSettings: reminderSettingsView(settings),
            serverTime: isoUtc(new Date())
          },
          200,
          env
        );
      }

      // POST /api/reminders/run (Admin) — procesa ahora los recordatorios pendientes
      if (request.method === "POST" && path === "/api/reminders/run") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const summary = await processReminders(env);
        return json({ ok: true, summary }, 200, env);
      }

      // PATCH /api/reminders/:id (Admin) — marcar enviado, cancelar o reintentar
      const reminderMatch = path.match(/^\/api\/reminders\/([^/]+)$/);
      if (reminderMatch && request.method === "PATCH") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const id = decodeURIComponent(reminderMatch[1]);
        const body = await request.json();
        const allowed = ["pending", "sent", "cancelled"];
        if (!allowed.includes(body?.status)) {
          return json({ error: "Estado inválido" }, 400, env);
        }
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

      // POST /api/test-notifications (Admin) — prueba los canales automáticos activos
      if (request.method === "POST" && path === "/api/test-notifications") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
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
            serviceName: "Crown Fade Signature",
            barberName: "Mateo Vega",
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
            failures.push("Correo: " + (err && err.message ? err.message : String(err)));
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
            failures.push("WhatsApp WAHA: " + (err && err.message ? err.message : String(err)));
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
            failures.push("Webhook: " + (err && err.message ? err.message : String(err)));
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

      return json({ error: "Ruta no encontrada" }, 404, env);
    } catch (err) {
      return json({ error: err.message || "Error interno en Cloudflare D1" }, 500, env);
    }
  },

  // Cron Trigger (ver [triggers] en wrangler.toml): envía los recordatorios vencidos.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      processReminders(env).catch((err) => console.error("Error procesando recordatorios:", err))
    );
  }
};
