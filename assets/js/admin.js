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
  let currentFilter = "todas";

  function loadEffectiveConfig() {
    const base = structuredClone(window.BARBER_CONFIG);
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || "null");
      if (saved) {
        if (saved.brandName) base.brandName = saved.brandName;
        if (saved.address) base.address = saved.address;
        if (saved.owner) base.owner = { ...base.owner, ...saved.owner };
        if (saved.emailjs) base.emailjs = { ...base.emailjs, ...saved.emailjs };
        if (saved.whatsappWebhook) base.whatsappWebhook = { ...base.whatsappWebhook, ...saved.whatsappWebhook };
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
    const filtered = allBookings.filter((b) => {
      if (currentFilter !== "todas" && b.status !== currentFilter) return false;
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
  }

  function hydrateSettingsForm() {
    $("#setBrandName").value = CFG.brandName || "";
    $("#setAddress").value = CFG.address || "";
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
  }

  function readSettingsForm() {
    const wa = cleanDigits($("#setOwnerWA").value) || window.BARBER_CONFIG.owner.whatsapp;
    return {
      brandName: $("#setBrandName").value.trim() || window.BARBER_CONFIG.brandName,
      address: $("#setAddress").value.trim() || window.BARBER_CONFIG.address,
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
      backendUrl: $("#setBackendUrl").value.trim()
    };
  }

  function toRemoteSettings(s) {
    return {
      brand_name: s.brandName,
      address: s.address,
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
      backend_url: s.backendUrl
    };
  }

  function applyRemoteSettingsToForm(remote) {
    if (!remote || typeof remote !== "object") return;
    const on = (v) => v === "1" || v === "true" || v === true;
    if (remote.brand_name) $("#setBrandName").value = remote.brand_name;
    if (remote.address) $("#setAddress").value = remote.address;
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
    return true;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    adminPin = "";
    allBookings = [];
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
    $("#refreshBtn").addEventListener("click", () => loadBookings().then(() => showToast("Agenda actualizada.")));
    $("#testNotifBtn").addEventListener("click", testNotifications);
    $("#searchInput").addEventListener("input", renderTable);
    $("#settingsForm").addEventListener("submit", saveSettings);

    $$("[data-tab]").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("[data-tab]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        $("#tabBookings").style.display = btn.dataset.tab === "bookings" ? "block" : "none";
        $("#tabSettings").style.display = btn.dataset.tab === "settings" ? "block" : "none";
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
