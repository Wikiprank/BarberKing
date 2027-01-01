/**
 * ============================================================
 *  BARBERKING — CLOUDFLARE WORKER API (CONECTADO A D1)
 * ============================================================
 *  Orquestador principal: enruta /api/* a rutas públicas y de admin,
 *  y ejecuta el cron de recordatorios automáticos.
 */
import { corsHeaders, json } from "./utils.js";
import { processReminders } from "./reminders.js";
import { handlePublicRoutes } from "./routes/public.js";
import { handleAdminRoutes } from "./routes/admin.js";
import { handleMedia } from "./media.js";
import { runMaintenance } from "./backup.js";

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    try {
      if (path.startsWith("/media/")) {
        const mediaResponse = await handleMedia(request, env, path);
        if (mediaResponse) return mediaResponse;
      }

      const publicResponse = await handlePublicRoutes(request, env, path, url);
      if (publicResponse) return publicResponse;

      const adminResponse = await handleAdminRoutes(request, env, path);
      if (adminResponse) return adminResponse;

      return json({ error: "Ruta no encontrada" }, 404, env);
    } catch (err) {
      return json({ error: err.message || "Error interno en Cloudflare D1" }, 500, env);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        try {
          await processReminders(env);
        } catch (err) {
          console.error("Error procesando recordatorios:", err);
        }
        try {
          await runMaintenance(env);
        } catch (err) {
          console.error("Error en mantenimiento diario:", err);
        }
      })()
    );
  }
};
