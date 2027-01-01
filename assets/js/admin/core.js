window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const STORAGE_BOOKINGS = "barberking_bookings_v1";
  const STORAGE_SETTINGS = "barberking_settings_v1";
  const SESSION_PIN_KEY = "barberking_admin_pin";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const ICON_EMPTY = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;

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

  const state = {
    CFG: null,
    backendAvailable: false,
    apiMode: "local",
    adminPin: sessionStorage.getItem(SESSION_PIN_KEY) || localStorage.getItem(SESSION_PIN_KEY) || "",
    allBookings: [],
    allReminders: [],
    reminderSettings: null,
    remindersAvailable: false,
    commissionPct: 50,
    barberCommissions: {},
    payments: [],
    paymentsAvailable: false,
    customReminders: [],
    barbers: [],
    currentFilter: "todas",
    payrollPeriod: "mes"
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
        if (saved.schedule) base.schedule = { ...(base.schedule || {}), ...saved.schedule };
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
    if (state.CFG.backendUrl) return state.CFG.backendUrl.replace(/\/+$/, "");
    if (window.location.protocol === "http:" || window.location.protocol === "https:") return window.location.origin;
    return null;
  }

  function apiUrl(route) {
    const base = getApiBase();
    if (!base) return null;
    if (state.apiMode === "php") {
      const cleanRoute = route.replace(/^\/api\//, "").replace(/^\/+/, "");
      return `${base}/api/index.php?route=${encodeURIComponent(cleanRoute)}`;
    }
    return `${base}${route}`;
  }

  function formatMoney(v) { return `${state.CFG.currency}${Number(v || 0).toFixed(0)}`; }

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
      const candidates = state.CFG.backendUrl
        ? [restCandidate, phpCandidate]
        : window.location.pathname.endsWith(".php")
          ? [phpCandidate, restCandidate]
          : [restCandidate, phpCandidate];
      for (const candidate of candidates) {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 6000);
        try {
          const res = await fetch(candidate.url, { signal: controller.signal });
          clearTimeout(t);
          if (res.ok) {
            const data = await res.json();
            if (data && data.ok) {
              state.backendAvailable = true;
              state.apiMode = candidate.mode;
              badge.className = "mode-pill server";
              const isD1 = data.database === "cloudflare-d1";
              const label = isD1 ? "Cloudflare D1" : "Servidor activo";
              badge.innerHTML = `<span class="live-dot" style="background:#34d399;"></span> ${label}`;
              if (d1El) d1El.textContent = isD1 ? "Conectado (Cloudflare D1)" : "Conectado (servidor activo)";
              setQuickInfo(true, isD1);
              return;
            }
          }
        } catch (_) {
          clearTimeout(t);
        }
      }
    }
    state.backendAvailable = false;
    state.apiMode = "local";
    badge.className = "mode-pill";
    badge.innerHTML = `<span class="live-dot"></span> Modo Navegador`;
    if (d1El) d1El.textContent = "Sin conexión · modo navegador";
    setQuickInfo(false, false);
  }

  async function loadBookings() {
    if (state.backendAvailable) {
      const res = await fetch(apiUrl("/api/bookings?limit=500"), { headers: { "x-admin-pin": state.adminPin } });
      if (res.status === 401) { AD.logout?.(); throw new Error("PIN incorrecto."); }
      const data = await res.json().catch(() => ({}));
      state.allBookings = data.bookings || [];
      state.bookingStats = data.stats || null;
      state.bookingsTotal = Number(data.total ?? state.allBookings.length);
    } else {
      try { state.allBookings = JSON.parse(localStorage.getItem(STORAGE_BOOKINGS) || "[]"); }
      catch (_) { state.allBookings = []; }
      state.bookingStats = null;
      state.bookingsTotal = state.allBookings.length;
    }
    AD.renderKPIs();
    AD.renderTable();
    const tabCount = $("#tabBookingsCount");
    if (tabCount) tabCount.textContent = String(state.bookingsTotal ?? state.allBookings.length);
    const syncLabel = $("#dashSyncLabel");
    if (syncLabel) syncLabel.textContent = state.backendAvailable ? "Sincronizado con la nube" : "Guardado en este dispositivo";
  }


  state.CFG = loadEffectiveConfig();

  Object.assign(AD, {
    STORAGE_BOOKINGS, STORAGE_SETTINGS, SESSION_PIN_KEY,
    DEFAULT_REMINDERS, REMINDER_STATUS, ICON_EMPTY,
    state, $, $$, loadEffectiveConfig, cleanDigits, escapeHtml,
    showToast, getApiBase, apiUrl, formatMoney, formatTime12,
    formatDateShort, detectBackend, loadBookings
  });
})(window.BKAdmin);
