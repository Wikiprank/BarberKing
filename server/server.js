/**
 * ============================================================
 *  BARBERKING — BACKEND AUTOMÁTICO (WHATSAPP + EMAIL)
 * ============================================================
 *  Envía notificaciones en segundo plano TANTO al dueño como
 *  al cliente al momento de confirmar una cita.
 *
 *  Requisitos: Node.js 18+
 *  Uso:
 *    cd server
 *    npm install
 *    cp .env.example .env  (y llena tus credenciales)
 *    npm start
 */

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT || 3000);
const BRAND = process.env.BRAND_NAME || "BarberKing";
const ADDRESS = process.env.SHOP_ADDRESS || "Av. Principal 402";
const CURRENCY = process.env.CURRENCY || "$";
const ADMIN_PIN = process.env.ADMIN_PIN || "barberking2026";
const OWNER_NAME = process.env.OWNER_NAME || "Dueño BarberKing";
const OWNER_WA = cleanDigits(process.env.OWNER_WHATSAPP || "18095550199");
const OWNER_EMAIL = process.env.OWNER_EMAIL || "dueno@barberking.com";
const WA_PROVIDER = (process.env.WHATSAPP_PROVIDER || "simulated").toLowerCase();

const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "bookings.json");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]", "utf8");

// Servir frontend estático (carpeta raíz)
app.use(express.static(path.join(__dirname, "..")));

function cleanDigits(v) {
  return String(v || "").replace(/\D+/g, "");
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function readBookings() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return [];
  }
}

function writeBookings(list) {
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2), "utf8");
  fs.renameSync(tmp, DATA_FILE);
}

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function formatTime12(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

function formatDateES(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

// ── Middleware Admin ─────────────────────────────────────────
function requireAdmin(req, res, next) {
  const pin = req.headers["x-admin-pin"];
  if (pin !== ADMIN_PIN) {
    return res.status(401).json({ error: "PIN de administrador inválido" });
  }
  next();
}

// ── Plantillas HTML Futuristas para Correo ───────────────────
function buildEmailHtml({ title, subtitle, booking, recipientRole }) {
  const greeting =
    recipientRole === "owner"
      ? `Nueva reserva recibida de <strong>${escapeHtml(booking.clientName)}</strong>.`
      : `Hola <strong>${escapeHtml(booking.clientName)}</strong>, tu espacio está asegurado.`;
  const waBtn =
    recipientRole === "owner"
      ? `https://wa.me/${cleanDigits(booking.clientPhone)}`
      : `https://wa.me/${OWNER_WA}`;
  const waBtnLabel =
    recipientRole === "owner" ? "Contactar al cliente por WhatsApp" : "Escribir a la barbería por WhatsApp";

  return `
  <!DOCTYPE html>
  <html lang="es">
  <body style="margin:0; padding:24px; background:#060607; font-family:Arial,Helvetica,sans-serif; color:#f7f5f0;">
    <table width="100%" cellspacing="0" cellpadding="0" style="max-width:580px; margin:0 auto; background:#0e0e12; border:1px solid #e2be6c55; border-radius:20px; overflow:hidden;">
      <tr>
        <td style="padding:28px 30px; background:linear-gradient(135deg,#17140d,#0e0e12); border-bottom:1px solid #26221a;">
          <div style="font-size:11px; letter-spacing:3.5px; color:#e2be6c; text-transform:uppercase; font-weight:bold;">${BRAND}</div>
          <h1 style="margin:8px 0 4px; font-size:22px; color:#f7f5f0;">${title}</h1>
          <p style="margin:0; font-size:13px; color:#a8a39a;">${subtitle}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 30px;">
          <p style="margin:0 0 18px; font-size:14px; color:#e5e0d6;">${greeting}</p>
          <div style="background:#070709; border:1px solid #e2be6c66; border-radius:14px; padding:16px; margin-bottom:20px;">
            <div style="font-size:10px; color:#e2be6c; letter-spacing:2.5px;">CÓDIGO DE PASE VIP</div>
            <div style="font-size:24px; font-weight:bold; letter-spacing:2px; margin-top:4px; color:#f4dca0;">${booking.code}</div>
          </div>
          <table width="100%" cellspacing="0" cellpadding="9" style="font-size:14px; border-collapse:collapse;">
            <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Servicio</td><td align="right"><strong>${escapeHtml(booking.serviceName)}</strong> (${booking.duration} min)</td></tr>
            <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Maestro</td><td align="right"><strong>${escapeHtml(booking.barberName)}</strong></td></tr>
            <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Fecha</td><td align="right"><strong>${formatDateES(booking.date)}</strong></td></tr>
            <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Hora</td><td align="right"><strong>${formatTime12(booking.time)}</strong></td></tr>
            <tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Total estimado</td><td align="right"><strong style="color:#e2be6c;">${CURRENCY}${booking.price}</strong></td></tr>
            ${recipientRole === "owner" ? `<tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">WhatsApp cliente</td><td align="right">+${escapeHtml(booking.clientPhone)}</td></tr><tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Correo cliente</td><td align="right">${escapeHtml(booking.clientEmail)}</td></tr>` : `<tr style="border-bottom:1px solid #1f1e24;"><td style="color:#8f8a80;">Dirección</td><td align="right">${escapeHtml(ADDRESS)}</td></tr>`}
            ${booking.notes ? `<tr><td style="color:#8f8a80;">Notas</td><td align="right">${escapeHtml(booking.notes)}</td></tr>` : ""}
          </table>
          <div style="margin-top:26px; text-align:center;">
            <a href="${waBtn}" style="display:inline-block; padding:12px 24px; background:#e2be6c; color:#0d0a04; font-weight:bold; text-decoration:none; border-radius:999px; font-size:13px;">${waBtnLabel}</a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 30px; text-align:center; font-size:11px; color:#6e6a62; border-top:1px solid #1f1e24;">
          Mensaje automático generado por ${BRAND}
        </td>
      </tr>
    </table>
  </body>
  </html>`;
}

// ── Envío real de Correo (Nodemailer SMTP) ───────────────────
function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true") === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

async function sendEmail({ to, subject, html }) {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(`[EMAIL SIMULADO] Para: ${to} | Asunto: ${subject}`);
    return { status: "simulated", detail: "SMTP no configurado en .env (modo simulado)" };
  }
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      html
    });
    return { status: "sent", detail: `Enviado correctamente a ${to}` };
  } catch (err) {
    console.error(`[EMAIL ERROR] ${to}:`, err.message);
    return { status: "error", detail: err.message };
  }
}

// ── Envío real de WhatsApp (Meta / Twilio / UltraMsg) ────────
async function sendWhatsApp({ to, message }) {
  const phone = cleanDigits(to);

  if (WA_PROVIDER === "simulated" || !WA_PROVIDER) {
    console.log(`[WA SIMULADO] Para: +${phone}\n${message}\n---`);
    return { status: "simulated", detail: "Proveedor WA en modo simulado (.env)" };
  }

  try {
    if (WA_PROVIDER === "meta") {
      const token = process.env.META_WA_TOKEN;
      const phoneId = process.env.META_WA_PHONE_NUMBER_ID;
      if (!token || !phoneId) throw new Error("Faltan META_WA_TOKEN o META_WA_PHONE_NUMBER_ID");
      const res = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: phone,
          type: "text",
          text: { body: message }
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || `Meta HTTP ${res.status}`);
      return { status: "sent", detail: `Meta Cloud API → +${phone}` };
    }

    if (WA_PROVIDER === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const token = process.env.TWILIO_AUTH_TOKEN;
      const from = process.env.TWILIO_WA_FROM;
      if (!sid || !token || !from) throw new Error("Faltan credenciales Twilio en .env");
      const auth = Buffer.from(`${sid}:${token}`).toString("base64");
      const params = new URLSearchParams({
        From: from,
        To: `whatsapp:+${phone}`,
        Body: message
      });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `Twilio HTTP ${res.status}`);
      return { status: "sent", detail: `Twilio → +${phone}` };
    }

    if (WA_PROVIDER === "ultramsg") {
      const instance = process.env.ULTRAMSG_INSTANCE_ID;
      const token = process.env.ULTRAMSG_TOKEN;
      if (!instance || !token) throw new Error("Faltan credenciales UltraMsg en .env");
      const res = await fetch(`https://api.ultramsg.com/${instance}/messages/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          to: `+${phone}`,
          body: message
        })
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `UltraMsg HTTP ${res.status}`);
      return { status: "sent", detail: `UltraMsg → +${phone}` };
    }

    throw new Error(`Proveedor WA desconocido: ${WA_PROVIDER}`);
  } catch (err) {
    console.error(`[WA ERROR] +${phone}:`, err.message);
    return { status: "error", detail: err.message };
  }
}

function buildMessages(booking) {
  const ownerMsg = [
    `🔔 *NUEVA CITA AGENDADA — ${BRAND}*`,
    ``,
    `Código: *${booking.code}*`,
    `Cliente: *${booking.clientName}*`,
    `WhatsApp: +${booking.clientPhone}`,
    `Correo: ${booking.clientEmail}`,
    `Servicio: *${booking.serviceName}* (${booking.duration} min)`,
    `Barbero: ${booking.barberName}`,
    `Fecha: *${formatDateES(booking.date)}*`,
    `Hora: *${formatTime12(booking.time)}*`,
    `Total: *${CURRENCY}${booking.price}*`,
    booking.notes ? `Notas: ${booking.notes}` : null
  ]
    .filter(Boolean)
    .join("\n");

  const clientMsg = [
    `✨ *¡Tu cita está confirmada en ${BRAND}!*`,
    ``,
    `Hola *${booking.clientName}*, este es tu pase digital:`,
    `🎫 Código: *${booking.code}*`,
    `💈 Servicio: *${booking.serviceName}* (${booking.duration} min)`,
    `✂️ Barbero: ${booking.barberName}`,
    `📅 Fecha: *${formatDateES(booking.date)}*`,
    `⏰ Hora: *${formatTime12(booking.time)}*`,
    `💵 Total: *${CURRENCY}${booking.price}*`,
    `📍 Dirección: ${ADDRESS}`,
    ``,
    `¡Te esperamos!`
  ].join("\n");

  return { ownerMsg, clientMsg };
}

// ── API Routes ───────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    brand: BRAND,
    whatsappProvider: WA_PROVIDER,
    emailConfigured: Boolean(getTransporter())
  });
});

app.get("/api/availability", (req, res) => {
  const { date } = req.query;
  const list = readBookings().filter(
    (b) => b.status !== "cancelada" && (!date || b.date === date)
  );
  const busySlots = list.map((b) => ({
    date: b.date,
    time: b.time,
    duration: b.duration,
    barberId: b.barberId,
    status: b.status
  }));
  res.json({ busySlots });
});

app.post("/api/bookings", async (req, res) => {
  const payload = req.body;
  if (!payload || !payload.date || !payload.time || !payload.clientName || !payload.clientPhone || !payload.clientEmail) {
    return res.status(400).json({ error: "Faltan campos obligatorios de la reserva." });
  }

  const list = readBookings();
  const start = timeToMinutes(payload.time);
  const end = start + Number(payload.duration || 45);

  const conflict = list.some((b) => {
    if (b.status === "cancelada" || b.date !== payload.date || b.barberId !== payload.barberId) return false;
    const bs = timeToMinutes(b.time);
    const be = bs + Number(b.duration || 45);
    return start < be && end > bs;
  });

  if (conflict) {
    return res.status(409).json({ error: "Ese horario acaba de ser reservado. Por favor elige otro." });
  }

  const booking = {
    ...payload,
    clientPhone: cleanDigits(payload.clientPhone),
    status: "confirmada",
    createdAt: new Date().toISOString(),
    notifications: {}
  };

  const { ownerMsg, clientMsg } = buildMessages(booking);

  // Enviar los 4 canales en paralelo
  const [waOwner, waClient, emOwner, emClient] = await Promise.all([
    sendWhatsApp({ to: OWNER_WA, message: ownerMsg }),
    sendWhatsApp({ to: booking.clientPhone, message: clientMsg }),
    sendEmail({
      to: OWNER_EMAIL,
      subject: `🔔 Nueva Cita ${booking.code} — ${booking.clientName} (${formatTime12(booking.time)})`,
      html: buildEmailHtml({
        title: "Nueva Cita Agendada",
        subtitle: "Alerta instantánea para administración",
        booking,
        recipientRole: "owner"
      })
    }),
    sendEmail({
      to: booking.clientEmail,
      subject: `✨ Confirmación de Cita ${booking.code} — ${BRAND}`,
      html: buildEmailHtml({
        title: "¡Tu cita está confirmada!",
        subtitle: "Presenta tu código al llegar a la barbería",
        booking,
        recipientRole: "client"
      })
    })
  ]);

  booking.notifications = {
    whatsappOwner: waOwner,
    whatsappClient: waClient,
    emailOwner: emOwner,
    emailClient: emClient
  };

  list.unshift(booking);
  writeBookings(list);

  res.status(201).json({
    booking,
    whatsappLinks: {
      owner: `https://wa.me/${OWNER_WA}?text=${encodeURIComponent(ownerMsg)}`,
      client: `https://wa.me/${booking.clientPhone}?text=${encodeURIComponent(clientMsg)}`
    }
  });
});

app.get("/api/bookings", requireAdmin, (req, res) => {
  res.json({ bookings: readBookings() });
});

app.patch("/api/bookings/:id", requireAdmin, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const list = readBookings();
  const idx = list.findIndex((b) => b.id === id);
  if (idx === -1) return res.status(404).json({ error: "Cita no encontrada" });
  list[idx].status = status;
  writeBookings(list);
  res.json({ booking: list[idx] });
});

app.delete("/api/bookings/:id", requireAdmin, (req, res) => {
  const list = readBookings().filter((b) => b.id !== req.params.id);
  writeBookings(list);
  res.json({ ok: true });
});

app.post("/api/test-notifications", requireAdmin, async (req, res) => {
  const [wa, em] = await Promise.all([
    sendWhatsApp({
      to: OWNER_WA,
      message: `🧪 *Prueba de alerta* desde ${BRAND}. Tu conexión de WhatsApp funciona correctamente.`
    }),
    sendEmail({
      to: OWNER_EMAIL,
      subject: `🧪 Prueba de correo — ${BRAND}`,
      html: `<div style="font-family:Arial;padding:20px;background:#090b12;color:#fff;border-radius:12px;"><h2>Conexión SMTP activa</h2><p>Tu correo <strong>${OWNER_EMAIL}</strong> recibirá las alertas de nuevas reservas en ${BRAND}.</p></div>`
    })
  ]);
  res.json({
    message: `WhatsApp: ${wa.status} | Correo: ${em.status}`,
    results: { wa, em }
  });
});

app.listen(PORT, () => {
  console.log(`\n⚡ ${BRAND} corriendo en http://localhost:${PORT}`);
  console.log(`   Admin panel: http://localhost:${PORT}/admin.html`);
  console.log(`   WhatsApp provider: ${WA_PROVIDER}`);
  console.log(`   SMTP Email: ${getTransporter() ? "ACTIVO" : "SIMULADO (configura .env)"}\n`);
});
