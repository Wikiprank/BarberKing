/**
 * Proveedores de notificaciones automáticas (WAHA WhatsApp, Resend, Brevo, Gmail Webhook y EmailJS).
 */
import { cleanDigits, parseSettingBool } from "./utils.js";

export function emailJsBaseReady(settings) {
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

export function getWahaConfig(env, settings = {}) {
  const url = String(env.WAHA_URL || settings.waha_url || "").trim().replace(/\/+$/, "");
  const session = String(env.WAHA_SESSION || settings.waha_session || "").trim();
  // La API key de WAHA es un secreto del Worker; nunca se lee de la base de datos.
  const apiKey = String(env.WAHA_API_KEY || "").trim();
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

export async function sendWahaText({ env, settings = {}, toPhone, text }) {
  const cfg = getWahaConfig(env, settings);
  if (!cfg.ready) throw new Error("WAHA no está configurado (faltan WAHA_URL / WAHA_SESSION)");
  const chatId = wahaChatId(toPhone);
  if (!chatId) throw new Error("Teléfono destino inválido para WAHA");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let res;
  try {
    res = await fetch(`${cfg.url}/api/sendText`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cfg.apiKey ? { "X-Api-Key": cfg.apiKey } : {})
      },
      body: JSON.stringify({ session: cfg.session, chatId, text: String(text || "") }),
      signal: controller.signal
    });
  } catch (err) {
    clearTimeout(timer);
    throw new Error(`No se pudo contactar WAHA (¿servidor despertando?): ${err && err.message ? err.message : String(err)}`);
  }
  clearTimeout(timer);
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

export function getAutoEmailProvider(env, settings = {}) {
  if (resendHasVerifiedDomain(env)) return "resend";
  if (env.EMAIL_WEBHOOK_URL || settings.email_webhook_url) return "webhook";
  if (env.BREVO_API_KEY) return "brevo";
  if (emailJsBaseReady(settings)) return "emailjs";
  if (env.RESEND_API_KEY) return "resend";
  return null;
}

export async function sendAutoEmail({ env, settings = {}, to, toName, subject, html, text, emailJsTemplateId, emailJsParams }) {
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
