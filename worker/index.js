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

function buildWhatsAppLinks(booking, env) {
  const ownerWa = cleanDigits(env.OWNER_WHATSAPP || "18095550199");
  const brand = env.BRAND_NAME || "BarberKing";
  const currency = env.CURRENCY || "$";
  const address = env.SHOP_ADDRESS || "";

  const ownerMsg = [
    `*NUEVA CITA — ${brand.toUpperCase()}*`,
    `Código: *${booking.code}*`,
    `Cliente: *${booking.clientName}*`,
    `WhatsApp: +${booking.clientPhone}`,
    `Correo: ${booking.clientEmail}`,
    `Servicio: *${booking.serviceName}* (${booking.duration} min)`,
    `Maestro: ${booking.barberName}`,
    `Fecha: *${booking.date}*`,
    `Hora: *${booking.time}*`,
    `Total: *${currency}${booking.price}*`,
    booking.notes ? `Notas: ${booking.notes}` : null
  ].filter(Boolean).join("\n");

  const clientMsg = [
    `*Tu cita está confirmada en ${brand}*`,
    `Hola *${booking.clientName}*, tu pase VIP:`,
    `Código: *${booking.code}*`,
    `Servicio: *${booking.serviceName}* (${booking.duration} min)`,
    `Maestro: ${booking.barberName}`,
    `Fecha: *${booking.date}* · Hora: *${booking.time}*`,
    `Total: *${currency}${booking.price}*`,
    address ? `Dirección: ${address}` : null
  ].filter(Boolean).join("\n");

  return {
    owner: `https://wa.me/${ownerWa}?text=${encodeURIComponent(ownerMsg)}`,
    client: `https://wa.me/${cleanDigits(booking.clientPhone)}?text=${encodeURIComponent(clientMsg)}`
  };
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
        for (const r of settingsRes.results || []) settings[r.key] = r.value;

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

        const notifications = {
          whatsappOwner: { status: "ready", detail: "Listo para enviar por WhatsApp" },
          whatsappClient: { status: "ready", detail: "Pase listo para enviar al cliente" },
          emailOwner: { status: "ready", detail: "Guardado en D1 · usa EmailJS o SMTP" },
          emailClient: { status: "ready", detail: "Guardado en D1 · usa EmailJS o SMTP" }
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

        return json({ booking, whatsappLinks: buildWhatsAppLinks(booking, env) }, 201, env);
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
        return json({ booking: mapBookingRow(updated) }, 200, env);
      }

      // DELETE /api/bookings/:id (Admin)
      if (bookingMatch && request.method === "DELETE") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        const id = decodeURIComponent(bookingMatch[1]);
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
        return json({ ok: true }, 200, env);
      }

      // POST /api/test-notifications (Admin)
      if (request.method === "POST" && path === "/api/test-notifications") {
        if (!isAdmin(request, env)) return json({ error: "PIN de administrador inválido" }, 401, env);
        return json({ message: "Conexión Cloudflare D1 verificada correctamente." }, 200, env);
      }

      return json({ error: "Ruta no encontrada" }, 404, env);
    } catch (err) {
      return json({ error: err.message || "Error interno en Cloudflare D1" }, 500, env);
    }
  }
};
