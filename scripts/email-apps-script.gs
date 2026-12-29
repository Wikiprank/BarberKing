/**
 * ============================================================
 *  BARBERKING — ENVÍO GRATIS DE CORREOS DESDE TU PROPIO GMAIL
 * ============================================================
 *  No necesitas dominio, ni Brevo, ni tarjeta: usa tu cuenta de Gmail.
 *  Límite de Gmail personal: ~100 correos/día (de sobra para una barbería).
 *
 *  1. Entra a https://script.google.com con tu cuenta de Gmail y crea un "Nuevo proyecto".
 *  2. Borra todo y pega este código completo.
 *  3. (Opcional) Escribe una clave secreta en SHARED_TOKEN y pon la misma en Cloudflare:
 *       npx wrangler secret put EMAIL_WEBHOOK_TOKEN
 *  4. Pulsa "Implementar" -> "Nueva implementación" -> "Aplicación web".
 *     - Ejecutar como: "Yo"
 *     - Quién tiene acceso: "Cualquier usuario"
 *     Autoriza los permisos de Gmail cuando Google los pida.
 *  5. Copia la URL que termina en /exec y guárdala como secreto en Cloudflare:
 *       npx wrangler secret put EMAIL_WEBHOOK_URL
 *  ¡Listo! Cada reserva y recordatorio enviará correos HTML reales desde tu Gmail.
 *
 *  Para comprobar que quedó bien: abre la URL /exec en el navegador y debe responder
 *  {"ok":true,"service":"BarberKing Gmail"}.
 */
var SHARED_TOKEN = "";

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonResponse_({ ok: true, service: "BarberKing Gmail" });
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (SHARED_TOKEN && String(data.token || "") !== SHARED_TOKEN) {
      return jsonResponse_({ ok: false, error: "Token inválido" });
    }
    if (!data.to || !data.subject) {
      return jsonResponse_({ ok: false, error: "Faltan datos (to/subject)" });
    }
    GmailApp.sendEmail(String(data.to), String(data.subject), String(data.text || ""), {
      htmlBody: String(data.html || data.text || ""),
      name: String(data.brand || "BarberKing")
    });
    return jsonResponse_({ ok: true });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
