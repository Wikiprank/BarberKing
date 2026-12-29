/**
 * ============================================================
 *  BARBERKING — PANEL DEL DUEÑO
 * ============================================================
 */
(function () {
  const STORAGE_BOOKINGS = "barberking_bookings_v1";
  const STORAGE_SETTINGS = "barberking_settings_v1";
  const SESSION_PIN_KEY = "barberking_admin_pin";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const ICON_EMPTY = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;

  let CFG = loadEffectiveConfig();
  let backendAvailable = false;
  let apiMode = "local"; // "rest" | "php" | "local"
  let adminPin = sessionStorage.getItem(SESSION_PIN_KEY) || "";
  let allBookings = [];
  let allReminders = [];
  let reminderSettings = null;
  let remindersAvailable = false;
  let currentFilter = "todas";

  const DEFAULT_REMINDERS = {
    appointmentEnabled: true,
    leadMinutes: 0,
    haircutEnabled: true,
    haircutDays: 21,
    haircutHour: 10,
    timezoneOffsetMinutes: -240
  };

  const REMINDER_STATUS = {
    pending: { label: "Programado", cls: "badge-ready" },
    ready: { label: "Listo para enviar", cls: "badge-sim" },
    sent: { label: "Enviado", cls: "badge-sent" },
    failed: { label: "Fallido", cls: "badge-err" },
    cancelled: { label: "Cancelado", cls: "badge-err" }
  };

  function loadEffectiveConfig() {
    const base = structuredClone(window.BARBER_CONFIG);
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || "null");
      if (saved) {
        if (saved.brandName) base.brandName = saved.brandName;
        if (saved.address) base.address = saved.address;
        if (saved.city) base.city = saved.city;
        if (saved.location) base.location = { ...(base.location || {}), ...saved.location };
        if (saved.owner) base.owner = { ...base.owner, ...saved.owner };
        if (saved.emailjs) base.emailjs = { ...base.emailjs, ...saved.emailjs };
        if (saved.whatsappWebhook) base.whatsappWebhook = { ...base.whatsappWebhook, ...saved.whatsappWebhook };
        if (saved.reminders) base.reminders = { ...(base.reminders || {}), ...saved.reminders };
        // Solo un backend guardado explícitamente reemplaza el de config.js;
        // un valor vacío de una sesión antigua en modo navegador no lo desactiva.
        if (typeof saved.backendUrl === "string" && saved.backendUrl.trim()) base.backendUrl = saved.backendUrl.trim();
      }
    } catch (_) {}
    return base;
  }

  function cleanDigits(str) { return String(str || "").replace(/\D+/g, ""); }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 3500);
  }

  function getApiBase() {
    if (CFG.backendUrl) return CFG.backendUrl.replace(/\/+$/, "");
    if (window.location.protocol === "http:" || window.location.protocol === "https:") return window.location.origin;
    return null;
  }

  function apiUrl(route) {
    const base = getApiBase();
    if (!base) return null;
    if (apiMode === "php") {
      const cleanRoute = route.replace(/^\/api\//, "").replace(/^\/+/, "");
      return `${base}/api/index.php?route=${encodeURIComponent(cleanRoute)}`;
    }
    return `${base}${route}`;
  }

  function formatMoney(v) { return `${CFG.currency}${Number(v || 0).toFixed(0)}`; }

  function formatTime12(hhmm) {
    if (!hhmm) return "—";
    const [h, m] = hhmm.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  }

  function formatDateShort(iso) {
    if (!iso) return "—";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "short" });
  }

  async function detectBackend() {
    const badge = $("#adminModeBadge");
    const d1El = $("#d1StatusText");
    const setQuickInfo = (connected, isD1) => {
      const quick = $(".d1-quickinfo");
      if (!quick) return;
      quick.innerHTML = connected
        ? `<span class="dot-mini ok"></span> ${isD1 ? "Conectado a Cloudflare D1: reservas y ajustes se guardan en la nube." : "Backend activo: reservas y ajustes se sincronizan con el servidor."}`
        : `<span class="dot-mini gold"></span> Sin backend activo: los datos se guardan en este dispositivo.`;
    };
    const base = getApiBase();
    if (base) {
      const restCandidate = { url: `${base}/api/health`, mode: "rest" };
      const phpCandidate = { url: `${base}/api/index.php?route=health`, mode: "php" };
      // Con un backendUrl explícito (Worker) la API es REST; en páginas .php sin
      // backendUrl conviene probar primero la ruta PHP para no generar un 404 evitable.
      const candidates = CFG.backendUrl
        ? [restCandidate, phpCandidate]
        : window.location.pathname.endsWith(".php")
          ? [phpCandidate, restCandidate]
          : [restCandidate, phpCandidate];
      for (const candidate of candidates) {
        try {
          const res = await fetch(candidate.url);
          if (res.ok) {
            const data = await res.json();
            if (data && data.ok) {
              backendAvailable = true;
              apiMode = candidate.mode;
              badge.className = "mode-pill server";
              const isD1 = data.database === "cloudflare-d1";
              const label = isD1 ? "Cloudflare D1" : "Servidor activo";
              badge.innerHTML = `<span class="live-dot" style="background:#34d399;"></span> ${label}`;
              if (d1El) d1El.textContent = isD1 ? "Conectado (Cloudflare D1)" : "Conectado (servidor activo)";
              setQuickInfo(true, isD1);
              return;
            }
          }
        } catch (_) {}
      }
    }
    backendAvailable = false;
    apiMode = "local";
    badge.className = "mode-pill";
    badge.innerHTML = `<span class="live-dot"></span> Modo Navegador`;
    if (d1El) d1El.textContent = "Sin conexión · modo navegador";
    setQuickInfo(false, false);
  }

  async function loadBookings() {
    if (backendAvailable) {
      const res = await fetch(apiUrl("/api/bookings"), { headers: { "x-admin-pin": adminPin } });
      if (res.status === 401) { logout(); throw new Error("PIN incorrecto."); }
      allBookings = (await res.json()).bookings || [];
    } else {
      try { allBookings = JSON.parse(localStorage.getItem(STORAGE_BOOKINGS) || "[]"); }
      catch (_) { allBookings = []; }
    }
    renderKPIs();
    renderTable();
    const tabCount = $("#tabBookingsCount");
    if (tabCount) tabCount.textContent = String(allBookings.length);
    const syncLabel = $("#dashSyncLabel");
    if (syncLabel) syncLabel.textContent = backendAvailable ? "Sincronizado con la nube" : "Guardado en este dispositivo";
  }

  function renderKPIs() {
    $("#kpiTotal").textContent = allBookings.length;
    $("#kpiConfirmed").textContent = allBookings.filter((b) => b.status === "confirmada").length;
    $("#kpiCompleted").textContent = allBookings.filter((b) => b.status === "completada").length;
    $("#kpiRevenue").textContent = formatMoney(
      allBookings.filter((b) => b.status !== "cancelada").reduce((a, b) => a + Number(b.price || 0), 0)
    );
  }

  function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function getReminderCfg() {
    return { ...DEFAULT_REMINDERS, ...(CFG.reminders || {}) };
  }

  function formatReminderDate(value) {
    if (!value) return "—";
    let s = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(" ", "T") + "Z";
    const dt = new Date(s);
    if (Number.isNaN(dt.getTime())) return String(value);
    return dt.toLocaleString("es-ES", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function truncateText(str, max) {
    const s = String(str || "");
    return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
  }

  async function loadReminders() {
    if (!backendAvailable) {
      remindersAvailable = false;
      allReminders = [];
      reminderSettings = null;
      renderReminders();
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/reminders"), { headers: { "x-admin-pin": adminPin } });
      if (res.status === 401) { logout(); throw new Error("PIN incorrecto."); }
      if (!res.ok) throw new Error("No se pudieron cargar los recordatorios.");
      const data = await res.json();
      allReminders = data.reminders || [];
      reminderSettings = data.reminderSettings || null;
      remindersAvailable = true;
    } catch (_) {
      allReminders = [];
      reminderSettings = null;
      remindersAvailable = false;
    }
    renderReminders();
  }

  function renderReminders() {
    const tbody = $("#remindersTableBody");
    const info = $("#reminderInfo");
    const tabCount = $("#tabRemindersCount");
    if (!tbody) return;

    const activeCount = allReminders.filter((r) => r.status === "pending" || r.status === "ready").length;
    if (tabCount) tabCount.textContent = String(activeCount);

    if (info) {
      if (!backendAvailable) {
        info.textContent = "Los recordatorios automáticos se procesan en Cloudflare. Conecta el panel con el Worker y D1 para verlos y enviarlos.";
      } else if (!remindersAvailable) {
        info.textContent = "No se pudo consultar la tabla de recordatorios. Verifica que la migración de D1 esté aplicada.";
      } else {
        const s = reminderSettings || {};
        const apptLabel = s.appointmentEnabled
          ? (Number(s.leadMinutes) > 0 ? `activado, ${s.leadMinutes} min antes` : "activado, a la hora exacta")
          : "desactivado";
        const hairLabel = s.haircutEnabled
          ? `activado, ${s.haircutDays} días después a las ${String(s.haircutHour).padStart(2, "0")}:00`
          : "desactivado";
        const tz = Number(s.timezoneOffsetMinutes || 0) / 60;
        const tzLabel = tz === 0 ? "UTC" : `UTC${tz > 0 ? "+" : ""}${tz}`;
        const readyCount = allReminders.filter((r) => r.status === "ready").length;
        const readyNote = readyCount
          ? ` · ${readyCount} listo(s) para enviar gratis por WhatsApp (pulsa WhatsApp y se marca como enviado).`
          : " · Los avisos por WhatsApp se envían gratis con un clic en el botón WhatsApp.";
        info.textContent = `Cita: ${apptLabel} · Próximo corte: ${hairLabel} · Zona horaria ${tzLabel}. El Worker revisa D1 cada minuto.${readyNote}`;
      }
    }

    if (!backendAvailable) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>Sin conexión con Cloudflare D1</strong>
          <p>Los recordatorios se programan y envían desde el Worker. Conecta el backend para verlos aquí.</p>
        </div>
      </td></tr>`;
      return;
    }

    if (!remindersAvailable) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>No se pudieron cargar los recordatorios</strong>
          <p>Revisa que la tabla <code>reminders</code> exista en D1 (aplica la migración) y vuelve a intentar.</p>
        </div>
      </td></tr>`;
      return;
    }

    if (!allReminders.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>Sin recordatorios todavía</strong>
          <p>Al crear una cita se programan dos avisos: el de la cita a su hora y el del próximo corte calculado.</p>
        </div>
      </td></tr>`;
      return;
    }

    tbody.innerHTML = allReminders
      .map((r) => {
        const b = r.booking || {};
        const meta = REMINDER_STATUS[r.status] || { label: r.status, cls: "badge-ready" };
        const typeLabel = r.type === "appointment" ? "Cita" : "Próximo corte";
        const initials = String(b.clientName || "?")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w.charAt(0))
          .join("")
          .toUpperCase();
        const waUrl = buildWALink(b.clientPhone, r.message || "");
        const isOpen = r.status === "pending" || r.status === "ready" || r.status === "failed";
        const canCancel = r.status === "pending" || r.status === "ready" || r.status === "failed";
        const isDone = r.status === "sent";
        const isCancelled = r.status === "cancelled";
        const actions = [];
        if (isOpen) {
          actions.push(`<a href="${waUrl}" target="_blank" rel="noopener" class="icon-btn wa" data-wa-reminder="${escapeHtml(r.id)}" title="Abre WhatsApp con el mensaje listo y marca el recordatorio como enviado">WhatsApp</a>`);
        }
        if (isOpen) {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|sent">Marcar enviado</button>`);
        }
        if (r.status === "failed") {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|pending">Reintentar</button>`);
        }
        if (canCancel) {
          actions.push(`<button type="button" class="icon-btn danger" data-reminder-status="${escapeHtml(r.id)}|cancelled">Cancelar</button>`);
        }
        if (isCancelled) {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|pending">Reactivar</button>`);
        }
        if (isDone) {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|pending">Reabrir</button>`);
        }

        const detailMain = r.detail || (r.status === "pending" ? "Se enviará cuando llegue la hora programada." : "");
        return `
        <tr>
          <td>
            <span class="code-pill">${escapeHtml(typeLabel)}</span>
            <div class="cell-sub">${escapeHtml(formatReminderDate(r.dueAt))}</div>
            ${isDone && r.sentAt ? `<div class="cell-sub dim">Enviado: ${escapeHtml(formatReminderDate(r.sentAt))}</div>` : ""}
          </td>
          <td>
            <div class="client-cell">
              <span class="avatar" aria-hidden="true">${escapeHtml(initials)}</span>
              <div>
                <strong>${escapeHtml(b.clientName || "—")}</strong>
                <div class="cell-sub">+${escapeHtml(b.clientPhone || "")}</div>
                <div class="cell-sub dim">${escapeHtml(b.code || "")}${b.serviceName ? " · " + escapeHtml(b.serviceName) : ""}</div>
              </div>
            </div>
          </td>
          <td>
            <strong>${escapeHtml(typeLabel)}</strong>
            <div class="cell-sub">${r.type === "appointment" ? "Aviso de cita" : "Aviso de próximo corte"}</div>
          </td>
          <td><span class="mini-pill ${meta.cls}">${escapeHtml(meta.label)}</span></td>
          <td>
            <strong>${escapeHtml(r.subject || "")}</strong>
            <div class="cell-sub" title="${escapeHtml(r.message || "")}">${escapeHtml(truncateText(r.message || "", 110))}</div>
            ${detailMain ? `<div class="cell-sub dim">${escapeHtml(detailMain)}</div>` : ""}
          </td>
          <td>
            <div class="actions-cell">
              ${actions.length ? actions.join("") : `<span class="cell-sub dim">${isDone ? "Completado" : "Sin acciones"}</span>`}
            </div>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("[data-reminder-status]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const val = btn.dataset.reminderStatus || "";
        const idx = val.lastIndexOf("|");
        if (idx < 1) return;
        updateReminderStatus(val.slice(0, idx), val.slice(idx + 1));
      })
    );

    tbody.querySelectorAll("[data-wa-reminder]").forEach((link) => {
      link.addEventListener("click", () => {
        const id = link.dataset.waReminder;
        if (id) updateReminderStatus(id, "sent", { fromWhatsApp: true });
      });
    });
  }

  async function updateReminderStatus(id, status, opts = {}) {
    if (!backendAvailable) return;
    try {
      const res = await fetch(apiUrl(`/api/reminders/${encodeURIComponent(id)}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-pin": adminPin },
        body: JSON.stringify({ status })
      });
      if (res.status === 401) { logout(); return; }
      if (!res.ok) throw new Error("No se pudo actualizar el recordatorio.");
      showToast(
        opts.fromWhatsApp
          ? "WhatsApp abierto: recordatorio marcado como enviado."
          : status === "sent"
            ? "Recordatorio marcado como enviado."
            : status === "cancelled"
              ? "Recordatorio cancelado."
              : "Recordatorio reprogramado."
      );
      await loadReminders();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  async function runReminders() {
    if (!backendAvailable) {
      showToast("Conecta Cloudflare D1 para procesar recordatorios.");
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/reminders/run"), {
        method: "POST",
        headers: { "x-admin-pin": adminPin }
      });
      if (res.status === 401) { logout(); return; }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron procesar los recordatorios.");
      const s = data.summary || {};
      showToast(`Revisados ${s.checked || 0}: ${s.sent || 0} enviados, ${s.ready || 0} listos, ${s.failed || 0} fallidos, ${s.expired || 0} vencidos.`);
      await loadReminders();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  function buildWALink(phone, text) {
    return `https://wa.me/${cleanDigits(phone)}?text=${encodeURIComponent(text)}`;
  }

  function notifPill(label, obj) {
    const st = obj?.status || "ready";
    const cls = st === "sent" ? "badge-sent" : st === "error" ? "badge-err" : st === "simulated" ? "badge-sim" : "badge-ready";
    return `<span class="mini-pill ${cls}" title="${escapeHtml(obj?.detail || "")}">${label}</span>`;
  }

  function renderTable() {
    const body = $("#bookingsTableBody");
    const q = ($("#searchInput").value || "").trim().toLowerCase();
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const filtered = allBookings.filter((b) => {
      if (currentFilter === "hoy") {
        if (b.date !== todayIso || b.status === "cancelada") return false;
      } else if (currentFilter !== "todas" && b.status !== currentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (b.clientName || "").toLowerCase().includes(q) ||
        (b.code || "").toLowerCase().includes(q) ||
        (b.clientPhone || "").includes(q) ||
        (b.clientEmail || "").toLowerCase().includes(q)
      );
    });

    if (!filtered.length) {
      body.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>Sin reservas por aquí</strong>
          <p>${allBookings.length ? "No hay citas que coincidan con este filtro o búsqueda." : "Aún no hay citas registradas. Las reservas de BarberKing aparecerán aquí al instante."}</p>
        </div>
      </td></tr>`;
      return;
    }

    body.innerHTML = filtered
      .map((b) => {
        const statusCls = b.status === "completada" ? "badge-sent" : b.status === "cancelada" ? "badge-err" : "badge-ready";
        const n = b.notifications || {};
        const initials = String(b.clientName || "?")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w.charAt(0))
          .join("")
          .toUpperCase();
        const waClientUrl = buildWALink(
          b.clientPhone,
          `Hola ${b.clientName}, te recordamos tu cita ${b.code} en ${CFG.brandName}: ${b.serviceName} con ${b.barberName} el ${formatDateShort(b.date)} a las ${formatTime12(b.time)}.`
        );
        return `
        <tr>
          <td>
            <span class="code-pill">${escapeHtml(b.code)}</span>
            <div class="cell-sub">${formatDateShort(b.date)} · ${formatTime12(b.time)}</div>
          </td>
          <td>
            <div class="client-cell">
              <span class="avatar" aria-hidden="true">${escapeHtml(initials)}</span>
              <div>
                <strong>${escapeHtml(b.clientName)}</strong>
                <div class="cell-sub">+${escapeHtml(b.clientPhone)}</div>
                <div class="cell-sub dim">${escapeHtml(b.clientEmail)}</div>
              </div>
            </div>
          </td>
          <td>
            <strong>${escapeHtml(b.serviceName)}</strong>
            <div class="cell-sub">${escapeHtml(b.barberName)} · ${formatMoney(b.price)}</div>
          </td>
          <td><span class="badge-status ${statusCls}">${escapeHtml(b.status)}</span></td>
          <td>
            <div class="mini-pills">
              ${notifPill("WA Dueño", n.whatsappOwner)}
              ${notifPill("WA Cli", n.whatsappClient)}
              ${notifPill("Mail Dueño", n.emailOwner)}
              ${notifPill("Mail Cli", n.emailClient)}
            </div>
          </td>
          <td>
            <div class="actions-cell">
              <a href="${waClientUrl}" target="_blank" rel="noopener" class="icon-btn wa">WhatsApp</a>
              ${b.status !== "completada" ? `<button type="button" class="icon-btn" data-status="${escapeHtml(b.id)}|completada">Lista</button>` : ""}
              ${b.status !== "cancelada" ? `<button type="button" class="icon-btn danger" data-status="${escapeHtml(b.id)}|cancelada">Cancelar</button>` : `<button type="button" class="icon-btn" data-status="${escapeHtml(b.id)}|confirmada">Reactivar</button>`}
              <button type="button" class="icon-btn danger" data-delete="${escapeHtml(b.id)}">Eliminar</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    body.querySelectorAll("[data-status]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const [id, st] = btn.dataset.status.split("|");
        updateBookingStatus(id, st);
      })
    );
    body.querySelectorAll("[data-delete]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (confirm("¿Eliminar definitivamente esta cita?")) deleteBooking(btn.dataset.delete);
      })
    );
  }

  async function updateBookingStatus(id, status) {
    if (backendAvailable) {
      await fetch(apiUrl(`/api/bookings/${encodeURIComponent(id)}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-pin": adminPin },
        body: JSON.stringify({ status })
      });
    } else {
      allBookings = allBookings.map((b) => (b.id === id ? { ...b, status } : b));
      localStorage.setItem(STORAGE_BOOKINGS, JSON.stringify(allBookings));
    }
    showToast(`Estado actualizado a "${status}".`);
    await loadBookings();
    await loadReminders();
  }

  async function deleteBooking(id) {
    if (backendAvailable) {
      await fetch(apiUrl(`/api/bookings/${encodeURIComponent(id)}`), {
        method: "DELETE",
        headers: { "x-admin-pin": adminPin }
      });
    } else {
      allBookings = allBookings.filter((b) => b.id !== id);
      localStorage.setItem(STORAGE_BOOKINGS, JSON.stringify(allBookings));
    }
    showToast("Cita eliminada.");
    await loadBookings();
    await loadReminders();
  }

  function hydrateSettingsForm() {
    $("#setBrandName").value = CFG.brandName || "";
    $("#setAddress").value = CFG.address || "";
    if ($("#setCity")) $("#setCity").value = CFG.city || "";
    if ($("#setMapLat")) $("#setMapLat").value = CFG.location?.lat ?? "";
    if ($("#setMapLng")) $("#setMapLng").value = CFG.location?.lng ?? "";
    $("#setOwnerName").value = CFG.owner?.name || "";
    $("#setOwnerWA").value = CFG.owner?.whatsapp || "";
    $("#setOwnerEmail").value = CFG.owner?.email || "";
    $("#setEjEnabled").checked = Boolean(CFG.emailjs?.enabled);
    $("#setEjPublic").value = CFG.emailjs?.publicKey || "";
    $("#setEjService").value = CFG.emailjs?.serviceId || "";
    $("#setEjClientTpl").value = CFG.emailjs?.clientTemplateId || "";
    $("#setEjOwnerTpl").value = CFG.emailjs?.ownerTemplateId || "";
    $("#setWaHookEnabled").checked = Boolean(CFG.whatsappWebhook?.enabled);
    $("#setWaHookUrl").value = CFG.whatsappWebhook?.url || "";
    $("#setBackendUrl").value = CFG.backendUrl || "";
    const rem = getReminderCfg();
    $("#setRemApptEnabled").checked = Boolean(rem.appointmentEnabled);
    $("#setRemLeadMin").value = clampInt(rem.leadMinutes, 0, 1440, 0);
    $("#setRemHairEnabled").checked = Boolean(rem.haircutEnabled);
    $("#setRemHairDays").value = clampInt(rem.haircutDays, 1, 365, 21);
    $("#setRemHairHour").value = clampInt(rem.haircutHour, 0, 23, 10);
    $("#setRemTzHours").value = Math.round(clampInt(rem.timezoneOffsetMinutes, -720, 840, -240) / 60);
  }

  function readSettingsForm() {
    const wa = cleanDigits($("#setOwnerWA").value) || window.BARBER_CONFIG.owner.whatsapp;
    const tzRaw = $("#setRemTzHours").value.trim();
    const tzMinutes = tzRaw === "" ? -240 : clampInt(Number(tzRaw) * 60, -720, 840, -240);
    const latRaw = $("#setMapLat")?.value.trim() ?? "";
    const lngRaw = $("#setMapLng")?.value.trim() ?? "";
    const latNum = latRaw === "" ? NaN : Number(latRaw);
    const lngNum = lngRaw === "" ? NaN : Number(lngRaw);
    const fallbackLoc = window.BARBER_CONFIG.location || { lat: 10.033776, lng: -69.360216 };
    return {
      brandName: $("#setBrandName").value.trim() || window.BARBER_CONFIG.brandName,
      address: $("#setAddress").value.trim() || window.BARBER_CONFIG.address,
      city: $("#setCity")?.value.trim() || window.BARBER_CONFIG.city,
      location: {
        lat: Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : fallbackLoc.lat,
        lng: Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : fallbackLoc.lng
      },
      owner: {
        name: $("#setOwnerName").value.trim() || window.BARBER_CONFIG.owner.name,
        whatsapp: wa,
        email: $("#setOwnerEmail").value.trim() || window.BARBER_CONFIG.owner.email,
        displayPhone: `+${wa}`
      },
      emailjs: {
        enabled: $("#setEjEnabled").checked,
        publicKey: $("#setEjPublic").value.trim(),
        serviceId: $("#setEjService").value.trim(),
        clientTemplateId: $("#setEjClientTpl").value.trim(),
        ownerTemplateId: $("#setEjOwnerTpl").value.trim()
      },
      whatsappWebhook: {
        enabled: $("#setWaHookEnabled").checked,
        url: $("#setWaHookUrl").value.trim()
      },
      reminders: {
        appointmentEnabled: $("#setRemApptEnabled").checked,
        leadMinutes: clampInt($("#setRemLeadMin").value, 0, 1440, 0),
        haircutEnabled: $("#setRemHairEnabled").checked,
        haircutDays: clampInt($("#setRemHairDays").value, 1, 365, 21),
        haircutHour: clampInt($("#setRemHairHour").value, 0, 23, 10),
        timezoneOffsetMinutes: tzMinutes
      },
      backendUrl: $("#setBackendUrl").value.trim()
    };
  }

  function toRemoteSettings(s) {
    return {
      brand_name: s.brandName,
      address: s.address,
      city: s.city,
      map_lat: s.location?.lat != null ? String(s.location.lat) : "",
      map_lng: s.location?.lng != null ? String(s.location.lng) : "",
      owner_name: s.owner.name,
      owner_whatsapp: s.owner.whatsapp,
      owner_email: s.owner.email,
      emailjs_enabled: s.emailjs.enabled ? "1" : "0",
      emailjs_public_key: s.emailjs.publicKey,
      emailjs_service_id: s.emailjs.serviceId,
      emailjs_client_template: s.emailjs.clientTemplateId,
      emailjs_owner_template: s.emailjs.ownerTemplateId,
      whatsapp_webhook_enabled: s.whatsappWebhook.enabled ? "1" : "0",
      whatsapp_webhook_url: s.whatsappWebhook.url,
      reminder_appointment_enabled: s.reminders.appointmentEnabled ? "1" : "0",
      reminder_lead_minutes: String(s.reminders.leadMinutes),
      reminder_haircut_enabled: s.reminders.haircutEnabled ? "1" : "0",
      reminder_haircut_days: String(s.reminders.haircutDays),
      reminder_haircut_hour: String(s.reminders.haircutHour),
      timezone_offset_minutes: String(s.reminders.timezoneOffsetMinutes),
      backend_url: s.backendUrl
    };
  }

  function applyRemoteSettingsToForm(remote) {
    if (!remote || typeof remote !== "object") return;
    const on = (v) => v === "1" || v === "true" || v === true;
    if (remote.brand_name) $("#setBrandName").value = remote.brand_name;
    if (remote.address) $("#setAddress").value = remote.address;
    if (remote.city !== undefined && $("#setCity")) $("#setCity").value = remote.city;
    if (remote.map_lat !== undefined && $("#setMapLat")) $("#setMapLat").value = remote.map_lat;
    if (remote.map_lng !== undefined && $("#setMapLng")) $("#setMapLng").value = remote.map_lng;
    if (remote.owner_name) $("#setOwnerName").value = remote.owner_name;
    if (remote.owner_whatsapp) $("#setOwnerWA").value = remote.owner_whatsapp;
    if (remote.owner_email) $("#setOwnerEmail").value = remote.owner_email;
    if (remote.emailjs_enabled !== undefined) $("#setEjEnabled").checked = on(remote.emailjs_enabled);
    if (remote.emailjs_public_key !== undefined) $("#setEjPublic").value = remote.emailjs_public_key;
    if (remote.emailjs_service_id !== undefined) $("#setEjService").value = remote.emailjs_service_id;
    if (remote.emailjs_client_template !== undefined) $("#setEjClientTpl").value = remote.emailjs_client_template;
    if (remote.emailjs_owner_template !== undefined) $("#setEjOwnerTpl").value = remote.emailjs_owner_template;
    if (remote.whatsapp_webhook_enabled !== undefined) $("#setWaHookEnabled").checked = on(remote.whatsapp_webhook_enabled);
    if (remote.whatsapp_webhook_url !== undefined) $("#setWaHookUrl").value = remote.whatsapp_webhook_url;
    if (remote.reminder_appointment_enabled !== undefined) $("#setRemApptEnabled").checked = on(remote.reminder_appointment_enabled);
    if (remote.reminder_lead_minutes !== undefined) $("#setRemLeadMin").value = clampInt(remote.reminder_lead_minutes, 0, 1440, 0);
    if (remote.reminder_haircut_enabled !== undefined) $("#setRemHairEnabled").checked = on(remote.reminder_haircut_enabled);
    if (remote.reminder_haircut_days !== undefined) $("#setRemHairDays").value = clampInt(remote.reminder_haircut_days, 1, 365, 21);
    if (remote.reminder_haircut_hour !== undefined) $("#setRemHairHour").value = clampInt(remote.reminder_haircut_hour, 0, 23, 10);
    if (remote.timezone_offset_minutes !== undefined) {
      $("#setRemTzHours").value = Math.round(clampInt(remote.timezone_offset_minutes, -720, 840, -240) / 60);
    }
    if (remote.backend_url !== undefined) $("#setBackendUrl").value = remote.backend_url;
  }

  async function loadBackendSettings() {
    if (!backendAvailable) return;
    try {
      const res = await fetch(apiUrl("/api/settings"), { headers: { "x-admin-pin": adminPin } });
      if (!res.ok) return;
      const data = await res.json();
      applyRemoteSettingsToForm(data.settings || {});
    } catch (_) {}
  }

  async function saveSettings(e) {
    e.preventDefault();
    const updated = readSettingsForm();
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(updated));
    CFG = loadEffectiveConfig();
    hydrateSettingsForm();

    let remoteOk = null;
    if (backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/settings"), {
          method: "PUT",
          headers: { "Content-Type": "application/json", "x-admin-pin": adminPin },
          body: JSON.stringify(toRemoteSettings(updated))
        });
        remoteOk = res.ok ? true : res.status === 404 || res.status === 405 ? null : false;
      } catch (_) {
        remoteOk = false;
      }
    }

    if (remoteOk === false) {
      showToast("Guardado en este dispositivo. No se pudo sincronizar con la base de datos.");
    } else if (remoteOk) {
      showToast("Configuración guardada y sincronizada con Cloudflare.");
    } else {
      showToast("Configuración guardada y aplicada a BarberKing.");
    }
    await detectBackend();
    await loadReminders();
  }

  async function testNotifications() {
    if (backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/test-notifications"), {
          method: "POST",
          headers: { "x-admin-pin": adminPin }
        });
        const data = await res.json();
        showToast(data.message || "Prueba enviada.");
        return;
      } catch (err) {
        showToast("Error: " + err.message);
        return;
      }
    }
    window.open(
      buildWALink(CFG.owner.whatsapp, `Prueba de alerta desde ${CFG.brandName}. Tu WhatsApp de dueño está vinculado correctamente.`),
      "_blank",
      "noopener"
    );
    showToast("Se abrió WhatsApp de prueba hacia el dueño.");
  }

  async function tryLogin(pin) {
    if (backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/bookings"), { headers: { "x-admin-pin": pin } });
        if (!res.ok) return false;
      } catch (_) {
        return false;
      }
    } else if (pin !== CFG.adminPin) {
      return false;
    }
    adminPin = pin;
    sessionStorage.setItem(SESSION_PIN_KEY, pin);
    $("#loginScreen").style.display = "none";
    $("#dashboardScreen").style.display = "block";
    $("#logoutBtn").style.display = "inline-flex";
    const today = $("#dashToday");
    if (today) {
      const label = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
      today.textContent = label.charAt(0).toUpperCase() + label.slice(1);
    }
    hydrateSettingsForm();
    await loadBackendSettings();
    await loadBookings();
    await loadReminders();
    return true;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    adminPin = "";
    allBookings = [];
    allReminders = [];
    reminderSettings = null;
    remindersAvailable = false;
    $("#dashboardScreen").style.display = "none";
    $("#loginScreen").style.display = "block";
    $("#logoutBtn").style.display = "none";
    const pinInput = $("#pinInput");
    if (pinInput) {
      pinInput.value = "";
      pinInput.focus();
    }
  }

  function setupReveal() {
    const els = $$(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    els.forEach((el) => observer.observe(el));
  }

  function bindEvents() {
    $("#loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      $("#loginErr").style.display = "none";
      if (!(await tryLogin($("#pinInput").value.trim()))) {
        $("#loginErr").textContent = "PIN incorrecto. Verifica tu acceso de administrador.";
        $("#loginErr").style.display = "block";
      }
    });
    $("#pinToggle")?.addEventListener("click", () => {
      const input = $("#pinInput");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      $("#pinToggle").setAttribute("aria-label", show ? "Ocultar PIN" : "Mostrar u ocultar PIN");
      $("#pinToggle").setAttribute("aria-pressed", show ? "true" : "false");
      input.focus();
    });
    $("#logoutBtn").addEventListener("click", logout);
    $("#refreshBtn").addEventListener("click", () =>
      Promise.all([loadBookings(), loadReminders()]).then(() => showToast("Agenda actualizada."))
    );
    $("#testNotifBtn").addEventListener("click", testNotifications);
    $("#runRemindersBtn")?.addEventListener("click", runReminders);
    $("#searchInput").addEventListener("input", renderTable);
    $("#settingsForm").addEventListener("submit", saveSettings);

    $$("[data-tab]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        $$("[data-tab]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        ["bookings", "reminders", "settings"].forEach((name) => {
          const panel = $("#tab" + name.charAt(0).toUpperCase() + name.slice(1));
          if (panel) panel.style.display = name === tab ? "block" : "none";
        });
        if (tab === "reminders") loadReminders();
      })
    );
    $$("[data-filter]").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("[data-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.dataset.filter;
        renderTable();
      })
    );
  }

  document.addEventListener("DOMContentLoaded", async () => {
    setupReveal();
    await detectBackend();
    bindEvents();
    if (adminPin) await tryLogin(adminPin);
  });
})();
