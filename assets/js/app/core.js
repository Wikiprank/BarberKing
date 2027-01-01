window.BKApp = window.BKApp || {};
(function (BK) {
  const ICONS = {
    arrowRight: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    star: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    check: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    wa: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
    mail: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
    cal: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    spark: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>`,
    clock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>`
  };

  let CFG = structuredClone(window.BARBER_CONFIG);

  const state = {
    step: 1,
    backendAvailable: false,
    apiMode: "rest", // "rest" (Worker) | "php" (API PHP)
    backendLabel: "",
    existingBookings: [],
    timeOffBlocks: [],
    selectedServiceId: CFG.services[0]?.id || null,
    selectedBarberId: CFG.barbers[0]?.id || null,
    selectedDate: null,
    selectedTime: null,
    slotPeriod: "all", // "all" | "morning" | "afternoon" | "evening"
    dateAutoAdvanced: false
  };
  const CLIENT_PROFILE_KEY = "barberking_client_profile_v1";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function cleanDigits(str) {
    return String(str || "").replace(/\D+/g, "");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg, duration = 3500) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), duration);
  }

  function formatMoney(amount) {
    return `${CFG.currency}${Number(amount).toFixed(0)}`;
  }

  function toISODate(dateObj) {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(
      dateObj.getDate()
    ).padStart(2, "0")}`;
  }

  function formatDateES(isoDate) {
    if (!isoDate) return "—";
    const [y, m, d] = isoDate.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("es-ES", {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  function formatTime12(hhmm) {
    if (!hhmm) return "—";
    const [h, m] = hhmm.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  }

  function timeToMinutes(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  }

  function minutesToTime(mins) {
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  }

  function generateCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return `BK-${out}`;
  }

  function getSelectedService() {
    return CFG.services.find((s) => s.id === state.selectedServiceId) || CFG.services[0];
  }

  function getSelectedBarber() {
    return CFG.barbers.find((b) => b.id === state.selectedBarberId) || CFG.barbers[0];
  }

  function getApiBase() {
    if (CFG.backendUrl) return CFG.backendUrl.replace(/\/+$/, "");
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return window.location.origin;
    }
    return null;
  }

  function apiUrl(route, query = "") {
    const base = getApiBase();
    if (!base) return null;
    if (state.apiMode === "php") {
      const cleanRoute = route.replace(/^\/api\//, "").replace(/^\/+/, "");
      return `${base}/api/index.php?route=${encodeURIComponent(cleanRoute)}${query ? "&" + query.replace(/^\?/, "") : ""}`;
    }
    return `${base}${route}${query ? "?" + query.replace(/^\?/, "") : ""}`;
  }

  function getAdminHref() {
    return window.location.pathname.endsWith(".php") ? "admin.php" : "admin.html";
  }

  function getBookingHref() {
    return window.location.pathname.endsWith(".php") ? "agendar.php" : "agendar.html";
  }

  function getLocationCoords() {
    const loc = CFG.location || {};
    if (loc.lat === null || loc.lat === undefined || loc.lng === null || loc.lng === undefined) return null;
    if (String(loc.lat).trim() === "" || String(loc.lng).trim() === "") return null;
    const lat = Number(loc.lat);
    const lng = Number(loc.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { lat, lng };
  }

  function buildMapsUrl(query) {
    if (!query) return "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  function parseJsonList(value) {
    if (Array.isArray(value)) return value;
    try {
      const parsed = JSON.parse(value || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  // Etiqueta del horario derivada de lo que el admin configuró en el panel
  // (días de trabajo + horas de atención), para que la página siempre
  // refleje el horario real y no una etiqueta desactualizada.
  function deriveHoursLabel(schedule) {
    const dayNamesShort = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const closedDays = (schedule.closedDays || []).map(Number);
    const openDays = [];
    for (let i = 0; i < 7; i++) {
      if (!closedDays.includes(i)) openDays.push(i);
    }
    if (!openDays.length) return "Cerrado";
    const fmt12 = (h) => {
      const hh = ((Math.round(Number(h) || 0) % 24) + 24) % 24;
      return `${hh % 12 || 12}:00 ${hh >= 12 ? "PM" : "AM"}`;
    };
    const hoursText = `${fmt12(schedule.openHour)} – ${fmt12(schedule.closeHour)}`;
    if (openDays.length === 7) return `Todos los días · ${hoursText}`;
    const rank = (d) => (d === 0 ? 7 : d);
    const sorted = [...openDays].sort((a, b) => rank(a) - rank(b));
    const isContiguous = sorted.every((d, i) => i === 0 || rank(d) === rank(sorted[i - 1]) + 1);
    const daysText = sorted.length === 1
      ? dayNamesShort[sorted[0]]
      : isContiguous
        ? `${dayNamesShort[sorted[0]]} – ${dayNamesShort[sorted[sorted.length - 1]]}`
        : sorted.map((d) => dayNamesShort[d]).join(", ");
    return `${daysText} · ${hoursText}`;
  }

  // Hidrata la configuración del sitio con lo que vive en Cloudflare D1.
  function applyCatalogFromBackend(data) {
    const settings = (data && data.settings) || {};
    const hasStructuredSchedule =
      settings.open_hour !== undefined ||
      settings.close_hour !== undefined ||
      settings.closed_days_json !== undefined;
    if (settings.brand_name) CFG.brandName = settings.brand_name;
    if (settings.tagline) CFG.tagline = settings.tagline;
    if (settings.address) CFG.address = settings.address;
    if (settings.city) CFG.city = settings.city;
    if (settings.map_lat !== undefined || settings.map_lng !== undefined) {
      const lat = Number(settings.map_lat);
      const lng = Number(settings.map_lng);
      const hasCoords =
        String(settings.map_lat ?? "").trim() !== "" &&
        String(settings.map_lng ?? "").trim() !== "" &&
        Number.isFinite(lat) && Number.isFinite(lng) &&
        lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
      if (hasCoords) CFG.location = { lat, lng };
    }
    if (settings.hours_label) CFG.hoursLabel = settings.hours_label;
    if (settings.currency) CFG.currency = settings.currency;
    if (settings.currency_code) CFG.currencyCode = settings.currency_code;
    if (settings.owner_name) CFG.owner.name = settings.owner_name;
    if (settings.owner_whatsapp) {
      CFG.owner.whatsapp = cleanDigits(settings.owner_whatsapp);
      CFG.owner.displayPhone = `+${CFG.owner.whatsapp}`;
    }
    if (settings.owner_email) CFG.owner.email = settings.owner_email;
    if (settings.open_hour !== undefined) CFG.schedule.openHour = Number(settings.open_hour) || CFG.schedule.openHour;
    if (settings.close_hour !== undefined) CFG.schedule.closeHour = Number(settings.close_hour) || CFG.schedule.closeHour;
    if (settings.slot_interval_minutes) {
      CFG.schedule.slotIntervalMinutes = Number(settings.slot_interval_minutes) || CFG.schedule.slotIntervalMinutes;
    }
    if (settings.closed_days_json !== undefined) {
      CFG.schedule.closedDays = parseJsonList(settings.closed_days_json).map(Number);
    }
    // Con horario estructurado en D1, la etiqueta se recalcula con esos datos.
    if (hasStructuredSchedule) CFG.hoursLabel = deriveHoursLabel(CFG.schedule);

    if (Array.isArray(data.services) && data.services.length) {
      CFG.services = data.services.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category || "",
        price: Number(item.price),
        duration: Number(item.duration),
        image: item.image || "",
        badge: item.badge || "",
        description: item.description || ""
      }));
    }
    if (Array.isArray(data.barbers) && data.barbers.length) {
      CFG.barbers = data.barbers.map((item) => ({
        id: item.id,
        name: item.name,
        role: item.role || "",
        experience: item.experience || "",
        rating: String(item.rating ?? "5.0"),
        reviews: Number(item.reviews || 0),
        image: item.image || "",
        specialties: parseJsonList(item.specialties ?? item.specialties_json)
      }));
    }

    if (!CFG.services.some((item) => item.id === state.selectedServiceId)) {
      state.selectedServiceId = CFG.services[0]?.id || null;
    }
    if (!CFG.barbers.some((item) => item.id === state.selectedBarberId)) {
      state.selectedBarberId = CFG.barbers[0]?.id || null;
    }
  }

  async function probeEndpoint(url) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(t);
      if (!res.ok) return null;
      const data = await res.json();
      return data && data.ok ? data : null;
    } catch (_) {
      clearTimeout(t);
      return null;
    }
  }

  async function loadCatalogFromBackend() {
    try {
      const res = await fetch(apiUrl("/api/catalog"));
      if (!res.ok) return;
      applyCatalogFromBackend(await res.json());
    } catch (_) {}
  }

  async function detectBackend() {
    const base = getApiBase();
    const badge = $("#connectionModeBadge");

    if (base) {
      const restCandidate = { url: `${base}/api/health`, mode: "rest" };
      const phpCandidate = { url: `${base}/api/index.php?route=health`, mode: "php" };
      // Con un backendUrl explícito (Worker) la API es REST; si está vacío se usa
      // primero la API PHP del mismo dominio para no generar un 404 evitable.
      const candidates = CFG.backendUrl ? [restCandidate, phpCandidate] : [phpCandidate, restCandidate];
      let data = null;
      let mode = "rest";

      for (const candidate of candidates) {
        data = await probeEndpoint(candidate.url);
        if (data) {
          mode = candidate.mode;
          break;
        }
      }

      if (data) {
        state.backendAvailable = true;
        state.apiMode = mode;
        state.backendLabel = data.database === "cloudflare-d1" ? "Cloudflare D1 Activo" : "Base de datos activa";
        if (badge) {
          badge.className = "mode-pill server";
          badge.innerHTML = `<span class="live-dot" style="background:#34d399;box-shadow:0 0 10px #34d399;"></span> ${escapeHtml(state.backendLabel)}`;
        }
        await loadCatalogFromBackend();
        await refreshBookings();
        return;
      }
    }

    state.backendAvailable = false;
    state.apiMode = "rest";
    state.backendLabel = "Base de datos sin conexión";
    state.existingBookings = [];
    if (badge) {
      badge.className = "mode-pill";
      badge.innerHTML = `<span class="live-dot" style="background:#f87171;box-shadow:0 0 10px #f87171;"></span> Base de datos sin conexión`;
    }
  }

  async function refreshBookings() {
    if (!state.backendAvailable) {
      state.existingBookings = [];
      state.timeOffBlocks = [];
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/availability", `date=${encodeURIComponent(state.selectedDate || "")}`));
      if (res.ok) {
        const data = await res.json();
        state.existingBookings = data.busySlots || [];
        state.timeOffBlocks = data.blocks || [];
        return;
      }
    } catch (_) {}
    state.existingBookings = [];
    state.timeOffBlocks = [];
  }

  Object.assign(BK, {
    ICONS, CFG, state, CLIENT_PROFILE_KEY, $, $$,
    cleanDigits, escapeHtml, showToast, formatMoney, toISODate,
    formatDateES, formatTime12, timeToMinutes, minutesToTime, generateCode,
    getSelectedService, getSelectedBarber, getApiBase, apiUrl,
    getAdminHref, getBookingHref, getLocationCoords, buildMapsUrl, detectBackend, refreshBookings
  });
})(window.BKApp);