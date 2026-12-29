/**
 * ============================================================
 *  BARBERKING — ENVÍO GRATIS DE CORREOS DESDE TU PROPIO GMAIL
 * ============================================================
 *  1. Entra a https://script.google.com y crea un "Nuevo proyecto".
 *  2. Borra todo y pega este código completo.
 *  3. Pulsa "Implementar" -> "Nueva implementación" -> "Aplicación web".
 *     - Ejecutar como: "Yo"
 *     - Quién tiene acceso: "Cualquier usuario"
 *  4. Copia la URL que termina en /exec y ejecútala como secreto en Cloudflare:
 *       npx wrangler secret put EMAIL_WEBHOOK_URL
 *  ¡Listo! Cada reserva enviará correos HTML reales desde tu Gmail gratis.
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents || "{}");
    if (!data.to || !data.subject) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Faltan datos" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    GmailApp.sendEmail(data.to, data.subject, data.text || "", {
      htmlBody: data.html || data.text || "",
      name: data.brand || "BarberKing"
    });
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
