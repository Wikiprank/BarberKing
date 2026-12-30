/**
 * Plantillas de mensajes (WhatsApp, enlaces wa.me, correos HTML y recordatorios).
 */
import {
  cleanDigits,
  escapeHtml,
  formatDateEsFull,
  formatDateEsLong,
  formatTime12,
  parseSettingNumber
} from "./utils.js";

export function buildBookingMessageTexts(booking, env, settings = {}) {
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

export function buildWhatsAppLinks(booking, env, settings = {}) {
  const texts = buildBookingMessageTexts(booking, env, settings);
  return {
    owner: `https://wa.me/${texts.ownerWa}?text=${encodeURIComponent(texts.ownerMsg)}`,
    client: `https://wa.me/${cleanDigits(booking.clientPhone)}?text=${encodeURIComponent(texts.clientMsg)}`
  };
}

export function buildBookingEmailHtml({ brand, title, subtitle, booking, recipientRole, currency, address, ownerWa, customBody }) {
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

export function buildReminderMessage(booking, reminderType, settings, env) {
  const brand = settings.brand_name || env.BRAND_NAME || "BarberKing";
  const lead = Math.max(0, Math.round(parseSettingNumber(settings, "reminder_lead_minutes", 0)));
  const haircutDays = Math.max(1, Math.round(parseSettingNumber(settings, "reminder_haircut_days", 28)));
  const siteUrl = String(env.PUBLIC_SITE_URL || "https://barberking.bqto.workers.dev").replace(/\/+$/, "");
  const dateLabel = formatDateEsLong(booking.booking_date);
  const timeLabel = formatTime12(booking.booking_time);
  const firstName = String(booking.client_name || "").trim().split(/\s+/)[0] || "amigo";

  if (reminderType === "appointment") {
    if (lead > 0) {
      const when = lead >= 60 && lead % 60 === 0
        ? `${lead / 60} hora${lead > 60 ? "s" : ""}`
        : `${lead} minutos`;
      return {
        subject: `⏰ Recordatorio de tu cita en ${brand}`,
        message: `Hola ${firstName} 💈 Te recordamos tu cita en ${brand} en ${when} (${dateLabel} a las ${timeLabel}) para ${booking.service_name} con ${booking.barber_name}.\n\nCódigo VIP: ${booking.code}. ¡Te esperamos!`,
        typeLabel: "Recordatorio de cita"
      };
    }
    return {
      subject: `🔥 Ya es tu turno en ${brand}`,
      message: `¡Hola ${firstName}! Ya es tu hora en ${brand} para tu ${booking.service_name} con ${booking.barber_name}. Tu sillón ya está listo 💈\n\nCódigo VIP: ${booking.code}`,
      typeLabel: "Recordatorio de cita"
    };
  }

  const timeAgo = haircutDays >= 28 && haircutDays <= 32 ? "casi un mes" : `${haircutDays} días`;
  const bookingUrl = `${siteUrl}/agendar.html?service=${encodeURIComponent(booking.service_id || "")}&barber=${encodeURIComponent(booking.barber_id || "")}`;

  return {
    subject: `✂️ ${firstName}, ya toca renovar tu corte en ${brand}`,
    message: [
      `¡Ey ${firstName}! ✂️🔥`,
      `Ya ha pasado ${timeAgo} desde tu último ${booking.service_name} en ${brand} y seguro ese estilo ya está pidiendo retoque.`,
      ``,
      `Tu maestro ${booking.barber_name} está listo para dejarte impecable otra vez.`,
      ``,
      `👉 Agenda tu turno en 20 segundos aquí:`,
      bookingUrl
    ].join("\n"),
    typeLabel: "Próximo corte"
  };
}
