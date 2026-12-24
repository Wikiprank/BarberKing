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
        if (saved.backendUrl !== undefined) base.backendUrl = saved.backendUrl;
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
    const base = getApiBase();
    if (base) {
      for (const candidate of [
        { url: `${base}/api/health`, mode: "rest" },
        { url: `${base}/api/index.php?route=health`, mode: "php" }
      ]) {
        try {
          const res = await fetch(candidate.url);
          if (res.ok) {
            const data = await res.json();
            if (data && data.ok) {
              backendAvailable = true;
              apiMode = candidate.mode;
              badge.className = "mode-pill server";
              const label = data.database === "cloudflare-d1" ? "Cloudflare D1" : "Servidor activo";
              badge.innerHTML = `<span class="live-dot" style="background:#34d399;"></span> ${label}`;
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
      body.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-3); padding:2.6rem;">
        No hay reservas registradas todavía. Las citas agendadas en BarberKing aparecerán aquí al instante.
      </td></tr>`;
      return;
    }

    body.innerHTML = filtered
      .map((b) => {
        const statusCls = b.status === "completada" ? "badge-sent" : b.status === "cancelada" ? "badge-err" : "badge-ready";
        const n = b.notifications || {};
        const waClientUrl = buildWALink(
          b.clientPhone,
          `Hola ${b.clientName}, te recordamos tu cita ${b.code} en ${CFG.brandName}: ${b.serviceName} con ${b.barberName} el ${formatDateShort(b.date)} a las ${formatTime12(b.time)}.`
        );
        return `
        <tr>
          <td>
            <strong class="mono" style="color:var(--gold-bright); font-size:0.84rem;">${escapeHtml(b.code)}</strong>
            <div style="font-size:0.77rem; color:var(--text-2);">${formatDateShort(b.date)} · ${formatTime12(b.time)}</div>
          </td>
          <td>
            <strong>${escapeHtml(b.clientName)}</strong>
            <div style="font-size:0.76rem; color:var(--text-2);">+${escapeHtml(b.clientPhone)}</div>
            <div style="font-size:0.73rem; color:var(--text-3);">${escapeHtml(b.clientEmail)}</div>
          </td>
          <td>
            <strong>${escapeHtml(b.serviceName)}</strong>
            <div style="font-size:0.76rem; color:var(--text-2);">${escapeHtml(b.barberName)} · ${formatMoney(b.price)}</div>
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
              ${b.status !== "completada" ? `<button type="button" class="icon-btn" data-status="${b.id}|completada">Lista</button>` : ""}
              ${b.status !== "cancelada" ? `<button type="button" class="icon-btn danger" data-status="${b.id}|cancelada">Cancelar</button>` : `<button type="button" class="icon-btn" data-status="${b.id}|confirmada">Reactivar</button>`}
              <button type="button" class="icon-btn danger" data-delete="${b.id}">Eliminar</button>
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

  function saveSettings(e) {
    e.preventDefault();
    const wa = cleanDigits($("#setOwnerWA").value) || window.BARBER_CONFIG.owner.whatsapp;
    const updated = {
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
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(updated));
    CFG = loadEffectiveConfig();
    detectBackend();
    showToast("Configuración guardada y aplicada a BarberKing.");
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
      const res = await fetch(apiUrl("/api/bookings"), { headers: { "x-admin-pin": pin } });
      if (!res.ok) return false;
    } else if (pin !== CFG.adminPin) {
      return false;
    }
    adminPin = pin;
    sessionStorage.setItem(SESSION_PIN_KEY, pin);
    $("#loginScreen").style.display = "none";
    $("#dashboardScreen").style.display = "block";
    $("#logoutBtn").style.display = "inline-flex";
    hydrateSettingsForm();
    await loadBookings();
    return true;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    adminPin = "";
    $("#dashboardScreen").style.display = "none";
    $("#loginScreen").style.display = "block";
    $("#logoutBtn").style.display = "none";
  }

  function bindEvents() {
    $("#loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      $("#loginErr").style.display = "none";
      if (!(await tryLogin($("#pinInput").value.trim()))) {
        $("#loginErr").textContent = "PIN incorrecto. Verifica adminPin en config.js.";
        $("#loginErr").style.display = "block";
      }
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
    await detectBackend();
    bindEvents();
    if (adminPin) await tryLogin(adminPin);
  });
})();
