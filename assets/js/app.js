/**
 * ============================================================
 *  BARBERKING — MOTOR DE RESERVAS, ANIMACIONES & NOTIFICACIONES
 * ============================================================
 */
(function () {
  // Crisp inline SVG icon helpers (zero emojis!)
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

  function parseJsonList(value) {
    if (Array.isArray(value)) return value;
    try {
      const parsed = JSON.parse(value || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  // Hidrata la configuración del sitio con lo que vive en Cloudflare D1.
  function applyCatalogFromBackend(data) {
    const settings = (data && data.settings) || {};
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
    if (settings.open_hour) CFG.schedule.openHour = Number(settings.open_hour) || CFG.schedule.openHour;
    if (settings.close_hour) CFG.schedule.closeHour = Number(settings.close_hour) || CFG.schedule.closeHour;
    if (settings.slot_interval_minutes) {
      CFG.schedule.slotIntervalMinutes = Number(settings.slot_interval_minutes) || CFG.schedule.slotIntervalMinutes;
    }
    if (settings.closed_days_json) {
      CFG.schedule.closedDays = parseJsonList(settings.closed_days_json).map(Number);
    }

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
    const t = setTimeout(() => controller.abort(), 1600);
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
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/availability", `date=${encodeURIComponent(state.selectedDate || "")}`));
      if (res.ok) {
        const data = await res.json();
        state.existingBookings = data.busySlots || [];
        return;
      }
    } catch (_) {}
    state.existingBookings = [];
  }

  // ── Branding ─────────────────────────────────────────────
  function hydrateBranding() {
    document.title = `${CFG.brandName} — Alta Barbería Futurista & Reservas`;
    const isBarberKing = CFG.brandName.toLowerCase() === "barberking";
    const styled = isBarberKing
      ? `BARBER<span class="king-accent">KING</span>`
      : escapeHtml(CFG.brandName.toUpperCase());

    const setHtml = (sel, val) => { const el = $(sel); if (el) el.innerHTML = val; };
    const setText = (sel, val) => { const el = $(sel); if (el) el.textContent = val; };

    setHtml("#brandLogoText", styled);
    setHtml("#footerBrand", styled);
    const brandSub = String(CFG.brandSubtitle || "ESCOBAR").toUpperCase();
    $$(".brand-sub").forEach((el) => { el.textContent = brandSub; });
    setText("#footerWordmark", CFG.brandName.toUpperCase());
    setText("#footerTagline", `${CFG.tagline}.`);
    setText("#footerAddress", `${CFG.address} · ${CFG.city}`);
    setText("#footerHours", CFG.hoursLabel);
    setText("#dockHours", CFG.hoursLabel.replace("AM – ", "").replace("PM", "PM"));
    setText("#dockLocation", CFG.city === "Tu Ciudad" ? "Barquisimeto" : CFG.city);
    setText("#headerHoursLabel", CFG.hoursLabel);
    setText("#footerPhone", `WhatsApp: ${CFG.owner.displayPhone || "+" + CFG.owner.whatsapp}`);
    setText("#footerEmail", CFG.owner.email);
    setText("#footerCity", CFG.city);
    setText("#footerBrandName", CFG.brandName);
    setText("#yearNow", new Date().getFullYear());

    hydrateLocation();
  }

  // ── Ubicación, horario semanal y enlaces de contacto ─────
  function buildWhatsAppLink(message) {
    const phone = cleanDigits(CFG.owner.whatsapp);
    if (!phone) return "";
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  // Coordenadas reales del local (D1: map_lat / map_lng; respaldo: config.js)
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

  function hydrateLocation() {
    const setText = (sel, val) => { const el = $(sel); if (el) el.textContent = val; };
    const address = String(CFG.address || "").trim();
    const city = String(CFG.city || "").trim();
    const fullAddress = city && !address.toLowerCase().includes(city.toLowerCase())
      ? [address, city].filter(Boolean).join(", ")
      : address;
    const coords = getLocationCoords();
    const mapQuery = coords ? `${coords.lat},${coords.lng}` : fullAddress;
    const waMessage = `Hola ${CFG.brandName} 👋 Quiero información sobre sus servicios y disponibilidad.`;
    const waLink = buildWhatsAppLink(waMessage);

    setText("#locationAddress", address || "-");
    setText("#locationCity", city || "-");
    setText("#locationMapCity", city || "-");
    setText("#locationHoursLabel", CFG.hoursLabel || "-");
    setText("#locationPhone", CFG.owner.displayPhone || (CFG.owner.whatsapp ? `+${CFG.owner.whatsapp}` : "-"));

    $$("#locationWaBtn, #ctaWaBtn, #floatingWaBtn").forEach((link) => {
      if (waLink) link.href = waLink;
    });

    const mapsBtn = $("#locationMapsBtn");
    if (mapsBtn && mapQuery) {
      mapsBtn.href = buildMapsUrl(mapQuery);
    }

    renderLocationHours();
  }

  function renderLocationHours() {
    const grid = $("#locationHoursGrid");
    const badge = $("#locationOpenBadge");
    if (!grid && !badge) return;

    const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const weekOrder = [1, 2, 3, 4, 5, 6, 0];
    const schedule = CFG.schedule || {};
    const closedDays = (schedule.closedDays || []).map(Number);
    const openHour = Number(schedule.openHour ?? 10);
    const closeHour = Number(schedule.closeHour ?? 21);
    const tzOffset = Number(CFG.reminders?.timezoneOffsetMinutes ?? 0);
    const shopNow = new Date(Date.now() + tzOffset * 60000);
    const today = shopNow.getUTCDay();
    const minutesNow = shopNow.getUTCHours() * 60 + shopNow.getUTCMinutes();
    const isOpenNow = !closedDays.includes(today) && minutesNow >= openHour * 60 && minutesNow < closeHour * 60;
    const fmtHour = (h) => `${h % 12 || 12}:00 ${h >= 12 ? "PM" : "AM"}`;

    if (grid) {
      grid.innerHTML = weekOrder
        .map((day) => {
          const isClosed = closedDays.includes(day);
          return `<div class="hours-row${isClosed ? " closed" : ""}${day === today ? " today" : ""}" data-day="${day}">
            <span>${dayNames[day]}</span>
            <strong>${isClosed ? "Cerrado" : `${fmtHour(openHour)} – ${fmtHour(closeHour)}`}</strong>
          </div>`;
        })
        .join("");
    }

    if (badge) {
      badge.textContent = isOpenNow ? "Abierto ahora" : "Cerrado ahora";
      badge.classList.toggle("open", isOpenNow);
    }

    const heroOpenText = $("#heroOpenText");
    if (heroOpenText) {
      heroOpenText.textContent = isOpenNow ? "Abierto ahora" : "Cerrado ahora";
      heroOpenText.classList.toggle("is-closed", !isOpenNow);
    }
  }

  // ── Services Editorial Cards ─────────────────────────────
  function renderServicesShowcase() {
    const container = $("#servicesShowcase");
    if (!container) return;
    container.innerHTML = CFG.services
      .map(
        (s) => `
      <article class="svc-card spot-card" data-book-service="${s.id}">
        <img src="${s.image}" alt="${escapeHtml(s.name)}" loading="lazy" />
        <div class="svc-top">
          <span class="svc-pill">${escapeHtml(s.badge)}</span>
          <span class="svc-price-tag">${formatMoney(s.price)}</span>
        </div>
        <div class="svc-content">
          <div class="svc-meta">${escapeHtml(s.category)} · ${s.duration} min</div>
          <h3>${escapeHtml(s.name)}</h3>
          <p>${escapeHtml(s.description)}</p>
          <span class="svc-cta">Agendar ahora ${ICONS.arrowRight}</span>
        </div>
      </article>`
      )
      .join("");

    container.querySelectorAll("[data-book-service]").forEach((card) => {
      card.addEventListener("click", () => {
        const svcId = card.dataset.bookService;
        if ($("#bookingServicesGrid")) {
          state.selectedServiceId = svcId;
          renderBookingServices();
          updateSummary();
          goToStep(2);
          $("#agendar")?.scrollIntoView({ behavior: "smooth" });
        } else {
          window.location.href = `${getBookingHref()}?service=${encodeURIComponent(svcId)}`;
        }
      });
    });
  }

  // ── Barbers Showcase ─────────────────────────────────────
  function renderBarbersShowcase() {
    const container = $("#barbersShowcase");
    if (!container) return;
    container.innerHTML = CFG.barbers
      .map(
        (b) => {
          const isSmart = /cualquiera/i.test(b.id);
          return `
      <article class="team-card spot-card${isSmart ? " team-card-smart" : ""}">
        <img src="${b.image}" alt="${escapeHtml(b.name)}" loading="lazy" />
        ${isSmart ? `<span class="team-smart-badge">${ICONS.cal} Cupo inmediato</span>` : ""}
        <span class="team-rating">${ICONS.star} ${escapeHtml(b.rating)}</span>
        <div class="team-body">
          <h3>${escapeHtml(b.name)}</h3>
          <div class="team-role">${escapeHtml(b.role)}</div>
          <div class="team-exp">${escapeHtml(b.experience)}</div>
          <div class="team-tags">
            ${b.specialties.map((t) => `<span class="team-tag">${escapeHtml(t)}</span>`).join("")}
          </div>
          <button type="button" class="btn btn-glass btn-sm" style="width:100%;" data-book-barber="${b.id}">
            Reservar con ${escapeHtml(b.name.split(" ")[0])}
            ${ICONS.arrowRight}
          </button>
        </div>
      </article>`;
        }
      )
      .join("");

    container.querySelectorAll("[data-book-barber]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const barberId = btn.dataset.bookBarber;
        if ($("#bookingBarbersGrid")) {
          state.selectedBarberId = barberId;
          renderBookingBarbers();
          updateSummary();
          goToStep(3);
          $("#agendar")?.scrollIntoView({ behavior: "smooth" });
        } else {
          window.location.href = `${getBookingHref()}?barber=${encodeURIComponent(barberId)}`;
        }
      });
    });
  }

  // ── Booking Step 1 ───────────────────────────────────────
  function renderBookingServices() {
    const grid = $("#bookingServicesGrid");
    if (!grid) return;
    grid.innerHTML = CFG.services
      .map(
        (s) => `
      <button type="button" class="pick-svc ${state.selectedServiceId === s.id ? "selected" : ""}" data-service="${s.id}">
        <img src="${s.image}" alt="${escapeHtml(s.name)}" />
        <div class="pick-svc-body">
          <div>
            <strong>${escapeHtml(s.name)}</strong>
            <p>${escapeHtml(s.description)}</p>
          </div>
          <div class="pick-svc-foot">
            <span class="dur">${s.duration} min</span>
            <span class="pr">${formatMoney(s.price)}</span>
          </div>
        </div>
      </button>`
      )
      .join("");

    grid.querySelectorAll("[data-service]").forEach((el) => {
      el.addEventListener("click", () => {
        state.selectedServiceId = el.dataset.service;
        state.selectedTime = null;
        renderBookingServices();
        renderTimeSlots();
        updateSummary();
      });
    });
  }

  // ── Booking Step 2 ───────────────────────────────────────
  function renderBookingBarbers() {
    const grid = $("#bookingBarbersGrid");
    if (!grid) return;
    grid.innerHTML = CFG.barbers
      .map(
        (b) => `
      <button type="button" class="pick-barber ${state.selectedBarberId === b.id ? "selected" : ""}" data-barber="${b.id}">
        <img src="${b.image}" alt="${escapeHtml(b.name)}" />
        <div class="pick-barber-info">
          <strong>${escapeHtml(b.name)}</strong>
          <small>${escapeHtml(b.role)}</small>
          <span class="pick-rating">${ICONS.star} ${escapeHtml(b.rating)} · ${b.reviews} reseñas</span>
        </div>
      </button>`
      )
      .join("");

    grid.querySelectorAll("[data-barber]").forEach((el) => {
      el.addEventListener("click", () => {
        state.selectedBarberId = el.dataset.barber;
        state.selectedTime = null;
        renderBookingBarbers();
        renderTimeSlots();
        updateSummary();
      });
    });
  }

  // ── Booking Step 3 ───────────────────────────────────────
  function buildAvailableDates() {
    const dates = [];
    const now = new Date();
    const { closedDays, maxAdvanceDays } = CFG.schedule;
    for (let i = 0; i < maxAdvanceDays && dates.length < 18; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      if (closedDays.includes(dt.getDay())) continue;
      dates.push(dt);
    }
    return dates;
  }

  function hasOpenSlotOnDate(dateIso) {
    const service = getSelectedService();
    if (!service) return false;
    const { openHour, closeHour, slotIntervalMinutes } = CFG.schedule;
    for (let m = openHour * 60; m + service.duration <= closeHour * 60; m += slotIntervalMinutes) {
      if (!isSlotBusy(dateIso, m, service.duration, state.selectedBarberId)) return true;
    }
    return false;
  }

  function findNextOpenDate(afterIso) {
    const dates = buildAvailableDates();
    for (const dt of dates) {
      const iso = toISODate(dt);
      if (afterIso && iso <= afterIso) continue;
      if (hasOpenSlotOnDate(iso)) return iso;
    }
    return null;
  }

  function renderDates() {
    const strip = $("#dateStrip");
    if (!strip) return;
    const dates = buildAvailableDates();
    if (!state.selectedDate && dates.length) {
      const firstOpen = dates.find((dt) => hasOpenSlotOnDate(toISODate(dt)));
      if (firstOpen) {
        state.selectedDate = toISODate(firstOpen);
        state.dateAutoAdvanced = state.selectedDate !== toISODate(dates[0]);
      } else {
        state.selectedDate = toISODate(dates[0]);
      }
    }

    strip.innerHTML = dates
      .map((dt) => {
        const iso = toISODate(dt);
        const dow = dt.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "");
        const mon = dt.toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
        return `
        <button type="button" class="date-chip ${state.selectedDate === iso ? "selected" : ""}" data-date="${iso}" aria-pressed="${state.selectedDate === iso ? "true" : "false"}">
          <span class="dow">${dow}</span>
          <span class="day">${dt.getDate()}</span>
          <span class="mon">${mon}</span>
        </button>`;
      })
      .join("");

    strip.querySelectorAll("[data-date]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.selectedDate = btn.dataset.date;
        state.selectedTime = null;
        state.dateAutoAdvanced = false;
        renderDates();
        await refreshBookings();
        renderTimeSlots();
        updateSummary();
      });
    });

    const activeChip = strip.querySelector(".date-chip.selected");
    if (activeChip) {
      activeChip.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    }
  }

  function isSlotBusy(dateIso, startMins, durationMins, barberId) {
    const endMins = startMins + durationMins;
    const realBarbers = CFG.barbers.filter((b) => b.id !== "cualquiera");
    const now = new Date();
    if (dateIso === toISODate(now)) {
      if (startMins < now.getHours() * 60 + now.getMinutes() + 20) return true;
    }
    const activeOnDate = state.existingBookings.filter(
      (b) => b.date === dateIso && b.status !== "cancelada"
    );
    const overlaps = (bk) => {
      const bs = timeToMinutes(bk.time);
      const be = bs + (bk.duration || 45);
      return startMins < be && endMins > bs;
    };
    if (barberId === "cualquiera") {
      return realBarbers.every((rb) => activeOnDate.some((bk) => bk.barberId === rb.id && overlaps(bk)));
    }
    return activeOnDate.some((bk) => bk.barberId === barberId && overlaps(bk));
  }

  function renderTimeSlots() {
    const grid = $("#slotsGrid");
    const emptyBox = $("#slotsEmptyBanner");
    const countEl = $("#slotsFreeCount");
    if (!grid) return;
    const service = getSelectedService();
    const { openHour, closeHour, slotIntervalMinutes } = CFG.schedule;
    const slots = [];
    for (let m = openHour * 60; m + service.duration <= closeHour * 60; m += slotIntervalMinutes) {
      const hhmm = minutesToTime(m);
      const period = m < 12 * 60 ? "morning" : m < 18 * 60 ? "afternoon" : "evening";
      slots.push({ hhmm, period, busy: isSlotBusy(state.selectedDate, m, service.duration, state.selectedBarberId) });
    }
    const freeCount = slots.filter((s) => !s.busy).length;
    if (countEl) {
      countEl.textContent = freeCount === 1 ? "1 cupo libre" : `${freeCount} cupos libres`;
    }

    const visibleSlots = state.slotPeriod === "all"
      ? slots
      : slots.filter((s) => s.period === state.slotPeriod);

    if (emptyBox) {
      if (freeCount === 0) {
        const nextIso = findNextOpenDate(state.selectedDate);
        emptyBox.style.display = "flex";
        emptyBox.innerHTML = `
          <span>No quedan horarios libres para <strong>${formatDateES(state.selectedDate)}</strong>.</span>
          ${nextIso ? `<button type="button" class="btn btn-outline-gold btn-sm" id="jumpNextOpenDate">Ir al ${formatDateES(nextIso)}</button>` : ""}
        `;
        const jumpBtn = $("#jumpNextOpenDate");
        if (jumpBtn && nextIso) {
          jumpBtn.addEventListener("click", async () => {
            state.selectedDate = nextIso;
            state.selectedTime = null;
            renderDates();
            await refreshBookings();
            renderTimeSlots();
            updateSummary();
          });
        }
      } else {
        emptyBox.style.display = "none";
        emptyBox.innerHTML = "";
      }
    }

    grid.innerHTML = visibleSlots.length
      ? visibleSlots
          .map(
            (s) => `
      <button type="button" class="slot-btn ${state.selectedTime === s.hhmm ? "selected" : ""}" data-time="${s.hhmm}" ${s.busy ? "disabled" : ""}>
        ${formatTime12(s.hhmm)}
      </button>`
          )
          .join("")
      : `<div class="slots-period-empty">No hay bloques en este rango horario. Prueba con "Todos".</div>`;

    grid.querySelectorAll("[data-time]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedTime = btn.dataset.time;
        renderTimeSlots();
        updateSummary();
      });
    });
  }

  function goToStep(stepNum) {
    state.step = stepNum;
    $$(".step-tab").forEach((el) => {
      const n = Number(el.dataset.step);
      el.classList.toggle("active", n === stepNum);
      el.classList.toggle("done", n < stepNum);
    });
    $$(".step-panel").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.panel) === stepNum);
    });
  }

  function updateSummary() {
    if (!$("#sumService")) return;
    const s = getSelectedService();
    const b = getSelectedBarber();
    $("#sumService").textContent = s ? s.name : "—";
    $("#sumDuration").textContent = s ? `${s.duration} min` : "—";
    $("#sumBarber").textContent = b ? b.name : "—";
    $("#sumDate").textContent = formatDateES(state.selectedDate);
    $("#sumTime").textContent = formatTime12(state.selectedTime);
    $("#sumPrice").textContent = s ? formatMoney(s.price) : "$0";
  }

  // ── Messages ─────────────────────────────────────────────
  function buildWhatsAppMessages(booking) {
    const niceDate = formatDateES(booking.date);
    const niceTime = formatTime12(booking.time);
    const brandLine = `*${CFG.brandName.toUpperCase()}${CFG.brandSubtitle ? " · " + String(CFG.brandSubtitle).toUpperCase() : ""}*`;
    const fullAddress = [CFG.address, CFG.city].filter(Boolean).join(", ");
    const coords = getLocationCoords();
    const mapUrl = buildMapsUrl(coords ? `${coords.lat},${coords.lng}` : fullAddress);

    const ownerMsg = [
      `💈 ${brandLine}`,
      `🔔 *NUEVA CITA AGENDADA*`,
      ``,
      `🎟️ Código: *${booking.code}*`,
      `👤 Cliente: *${booking.clientName}*`,
      `📱 WhatsApp: +${booking.clientPhone}`,
      `✉️ Correo: ${booking.clientEmail}`,
      ``,
      `✂️ Servicio: *${booking.serviceName}* (${booking.duration} min)`,
      `💈 Maestro: ${booking.barberName}`,
      `📅 Fecha: *${niceDate}*`,
      `⏰ Hora: *${niceTime}*`,
      `💰 Total: *${formatMoney(booking.price)}*`,
      booking.notes ? `📝 Notas: ${booking.notes}` : null
    ]
      .filter((x) => x !== null)
      .join("\n");

    const clientMsg = [
      `💈 ${brandLine}`,
      `✅ *¡Tu cita está confirmada!*`,
      ``,
      `Hola *${booking.clientName}*, este es tu pase VIP:`,
      ``,
      `🎟️ Código: *${booking.code}*`,
      `✂️ Servicio: *${booking.serviceName}* (${booking.duration} min)`,
      `💈 Maestro: ${booking.barberName}`,
      `📅 Fecha: *${niceDate}*`,
      `⏰ Hora: *${niceTime}*`,
      `💰 Total: *${formatMoney(booking.price)}*`,
      fullAddress ? `📍 Dirección: ${fullAddress}` : null,
      mapUrl ? `🗺️ Cómo llegar: ${mapUrl}` : null,
      booking.notes ? `📝 Notas: ${booking.notes}` : null,
      ``,
      `Muestra tu código al llegar. ¡Te esperamos!`
    ]
      .filter((x) => x !== null)
      .join("\n");

    return {
      ownerMsg,
      clientMsg,
      ownerUrl: `https://wa.me/${cleanDigits(CFG.owner.whatsapp)}?text=${encodeURIComponent(ownerMsg)}`,
      clientUrl: `https://wa.me/${cleanDigits(booking.clientPhone)}?text=${encodeURIComponent(clientMsg)}`
    };
  }

  function renderQR(seedText) {
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const size = 21;
    let rects = "";
    const finder = (ox, oy) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          if (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)) {
            rects += `<rect x="${ox + x}" y="${oy + y}" width="1" height="1" fill="#0b0b0e"/>`;
          }
        }
      }
    };
    finder(0, 0);
    finder(size - 7, 0);
    finder(0, size - 7);
    let s = hash >>> 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if ((x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8)) continue;
        s = (s * 1664525 + 1013904223) >>> 0;
        if ((s & 0x3) < 2) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="#0b0b0e"/>`;
      }
    }
    return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
  }

  function buildGoogleCalendarUrl(booking) {
    const [y, m, d] = booking.date.split("-").map(Number);
    const [hh, mm] = booking.time.split(":").map(Number);
    const start = new Date(y, m - 1, d, hh, mm);
    const end = new Date(start.getTime() + booking.duration * 60000);
    const fmt = (dt) =>
      `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}T${String(dt.getHours()).padStart(2, "0")}${String(dt.getMinutes()).padStart(2, "0")}00`;
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `${booking.serviceName} — ${CFG.brandName}`,
      dates: `${fmt(start)}/${fmt(end)}`,
      details: `Código VIP: ${booking.code}\nMaestro: ${booking.barberName}\nTotal estimado: ${formatMoney(booking.price)}`,
      location: `${CFG.address}, ${CFG.city}`
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  function downloadICS(booking) {
    const [y, m, d] = booking.date.split("-").map(Number);
    const [hh, mm] = booking.time.split(":").map(Number);
    const start = new Date(y, m - 1, d, hh, mm);
    const end = new Date(start.getTime() + booking.duration * 60000);
    const fmt = (dt) =>
      `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}T${String(dt.getHours()).padStart(2, "0")}${String(dt.getMinutes()).padStart(2, "0")}00`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//BarberKing//Reservas//ES",
      "BEGIN:VEVENT",
      `UID:${booking.code}@barberking.com`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${booking.serviceName} - ${CFG.brandName}`,
      `DESCRIPTION:Código: ${booking.code}\\nMaestro: ${booking.barberName}\\nTotal: ${formatMoney(booking.price)}`,
      `LOCATION:${CFG.address}, ${CFG.city}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `BarberKing-${booking.code}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmBooking(e) {
    e.preventDefault();
    const errBox = $("#formError");
    errBox.style.display = "none";

    if (!state.backendAvailable) {
      errBox.textContent = "Sin conexión con la base de datos. No se puede confirmar la reserva en este momento.";
      errBox.style.display = "block";
      return;
    }

    if (!state.selectedDate || !state.selectedTime) {
      goToStep(3);
      showToast("Selecciona una fecha y horario disponible.");
      return;
    }

    const clientName = $("#clientName").value.trim();
    const country = $("#phoneCountry").value;
    const rawPhone = cleanDigits($("#clientPhone").value);
    const clientEmail = $("#clientEmail").value.trim();
    const notes = $("#clientNotes").value.trim();

    if (clientName.length < 3) {
      errBox.textContent = "Por favor escribe tu nombre y apellido.";
      errBox.style.display = "block";
      return;
    }
    if (rawPhone.length < 7) {
      errBox.textContent = "Ingresa un número de WhatsApp válido (mínimo 7 dígitos).";
      errBox.style.display = "block";
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
      errBox.textContent = "Ingresa un correo electrónico válido.";
      errBox.style.display = "block";
      return;
    }

    const service = getSelectedService();
    let barber = getSelectedBarber();
    if (barber.id === "cualquiera") {
      const reals = CFG.barbers.filter((b) => b.id !== "cualquiera");
      barber = reals.find((rb) => !isSlotBusy(state.selectedDate, timeToMinutes(state.selectedTime), service.duration, rb.id)) || reals[0];
    }

    const clientPhone = rawPhone.startsWith(country) ? rawPhone : `${country}${rawPhone}`;
    const btn = $("#confirmBookingBtn");
    btn.disabled = true;
    btn.textContent = "Guardando reserva en la base de datos…";

    const booking = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      code: generateCode(),
      serviceId: service.id,
      serviceName: service.name,
      duration: service.duration,
      price: service.price,
      barberId: barber.id,
      barberName: barber.name,
      date: state.selectedDate,
      time: state.selectedTime,
      clientName,
      clientPhone,
      clientEmail,
      notes,
      status: "confirmada",
      createdAt: new Date().toISOString()
    };

    try {
      let waLinks = buildWhatsAppMessages(booking);
      const res = await fetch(apiUrl("/api/bookings"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(booking)
      });
      let data = {};
      try {
        data = await res.json();
      } catch (_) {}
      if (!res.ok) throw new Error(data.error || "Ese horario acaba de ser ocupado.");
      Object.assign(booking, data.booking);
      if (data.whatsappLinks) {
        waLinks = { ...waLinks, ownerUrl: data.whatsappLinks.owner, clientUrl: data.whatsappLinks.client };
      }
      await refreshBookings();
      try {
        localStorage.setItem(
          CLIENT_PROFILE_KEY,
          JSON.stringify({ name: clientName, country, phone: rawPhone, email: clientEmail })
        );
      } catch (_) {}
      renderTicket(booking, waLinks);
      showToast("Reserva guardada en la base de datos. Tu pase VIP está listo.");
    } catch (err) {
      errBox.textContent = err.message || "Error al confirmar la reserva.";
      errBox.style.display = "block";
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg> Confirmar cita`;
    }
  }

  function badgeMeta(status) {
    if (status === "sent") return { cls: "badge-sent", label: "Enviado" };
    if (status === "error") return { cls: "badge-err", label: "Revisar" };
    if (status === "simulated") return { cls: "badge-sim", label: "Simulado" };
    return { cls: "badge-ready", label: "Listo" };
  }

  function renderTicket(booking, waLinks) {
    $("#bookingFlowContainer").style.display = "none";
    const view = $("#ticketView");
    view.style.display = "block";

    const n = booking.notifications || {};
    const mEC = badgeMeta(n.emailClient?.status);
    const mEO = badgeMeta(n.emailOwner?.status);

    view.innerHTML = `
      <div class="ticket-head">
        <div class="ticket-check">${ICONS.check}</div>
        <h3 class="display-h2" style="font-size:2.3rem; margin-bottom:0.5rem;">Reserva <em>confirmada</em></h3>
        <p style="color:var(--text-2); font-weight:300;">
          Tu pase digital <strong class="mono" style="color:var(--gold-bright);">${escapeHtml(booking.code)}</strong> ha sido generado.
          ${n.emailClient?.status === "sent"
            ? `Enviamos tu confirmación automáticamente a <strong>${escapeHtml(booking.clientEmail)}</strong>.`
            : "Guarda tu código o añádelo a tu calendario."}
        </p>
      </div>

      <div class="vip-pass">
        <div class="vip-pass-main">
          <div class="vip-kicker">${escapeHtml(CFG.brandName.toUpperCase())} · PASE VIP</div>
          <div class="vip-code-row">
            <div class="vip-code">${escapeHtml(booking.code)}</div>
            <button type="button" class="btn btn-glass btn-sm" id="copyCodeBtn">Copiar código</button>
          </div>
          <div class="vip-grid">
            <div><small>Cliente</small><strong>${escapeHtml(booking.clientName)}</strong></div>
            <div><small>Maestro</small><strong>${escapeHtml(booking.barberName)}</strong></div>
            <div><small>Servicio</small><strong>${escapeHtml(booking.serviceName)}</strong></div>
            <div><small>Inversión</small><strong class="mono">${booking.duration} min · ${formatMoney(booking.price)}</strong></div>
            <div><small>Fecha</small><strong>${formatDateES(booking.date)}</strong></div>
            <div><small>Hora</small><strong class="mono">${formatTime12(booking.time)}</strong></div>
          </div>
        </div>
        <div class="vip-pass-qr">
          <div class="qr-frame">${renderQR(booking.code + booking.date + booking.time)}</div>
          <small style="font-size:0.72rem; color:var(--text-2);">Muestra este QR en recepción</small>
        </div>
      </div>

      <div class="dispatch-grid">
        <div class="dispatch-card">
          <div class="dispatch-top">
            <strong>${ICONS.mail} Tu confirmación por correo</strong>
            <span class="badge-status ${mEC.cls}">${mEC.label}</span>
          </div>
          <p>${escapeHtml(n.emailClient?.detail || "Envío automático procesado")}</p>
        </div>

        <div class="dispatch-card">
          <div class="dispatch-top">
            <strong>${ICONS.mail} Aviso automático al salón</strong>
            <span class="badge-status ${mEO.cls}">${mEO.label}</span>
          </div>
          <p>${escapeHtml(n.emailOwner?.detail || "Notificación automática al dueño")}</p>
        </div>
      </div>

      <div class="ticket-actions">
        <a href="${buildGoogleCalendarUrl(booking)}" target="_blank" rel="noopener" class="btn btn-gold">${ICONS.cal} Google Calendar</a>
        <button type="button" class="btn btn-outline-gold" id="downloadIcsBtn">${ICONS.cal} Descargar .ics</button>
        <a href="${waLinks.clientUrl}" target="_blank" rel="noopener" class="btn btn-wa">${ICONS.wa} Guardar en WhatsApp</a>
        <button type="button" class="btn btn-glass" id="newBookingBtn">Hacer otra reserva</button>
      </div>
    `;

    $("#copyCodeBtn")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(booking.code);
        showToast(`Código ${booking.code} copiado.`);
      } catch (_) {
        showToast(`Tu código es ${booking.code}`);
      }
    });
    $("#downloadIcsBtn").addEventListener("click", () => downloadICS(booking));
    $("#newBookingBtn").addEventListener("click", () => {
      $("#bookingForm").reset();
      state.selectedTime = null;
      view.style.display = "none";
      $("#bookingFlowContainer").style.display = "block";
      goToStep(1);
      renderTimeSlots();
      updateSummary();
    });

    $("#agendar").scrollIntoView({ behavior: "smooth" });
  }

  // ── Scroll Reveal, Nav activa, Progreso & Mouse Spotlight ─
  // ── Asesor de Estilo BK ──────────────────────────────────
  const SF_LABELS = {
    focus: { corte: "Corte", barba: "Barba", total: "Experiencia total", color: "Color y diseño" },
    time: { rapido: "30–45 min", normal: "60–90 min", libre: "Sin prisa" },
    vibe: { clasico: "Clásico", atrevido: "Editorial", elegante: "Elegante" }
  };

  function pickStyleService(key) {
    const ids = { fade: "crown-fade", barba: "ritual-barba", vip: "experiencia-king", color: "color-diseno" };
    const patterns = {
      fade: /fade|corte|clásic|clasic/i,
      barba: /barba|vapor|esculp/i,
      vip: /king|vip|experiencia|total/i,
      color: /color|platinado|diseño|diseno|editorial/i
    };
    return (
      CFG.services.find((s) => s.id === ids[key]) ||
      CFG.services.find((s) => patterns[key].test(`${s.name} ${s.category}`)) ||
      CFG.services[0] ||
      null
    );
  }

  function pickStyleBarber(key) {
    const real = CFG.barbers.filter((b) => b.id !== "cualquiera");
    if (!real.length) return CFG.barbers[0] || null;
    const patterns = {
      fade: [/fade/i, /visagismo/i, /geom/i, /director/i, /barber/i],
      barba: [/barba/i, /ritual/i, /vapor/i, /visagismo/i],
      vip: [/director/i, /visagismo/i, /fade/i, /barber/i],
      color: [/color/i, /platinado/i, /editorial/i, /styling/i, /tijera/i]
    }[key];
    let best = real[0];
    let bestScore = -1;
    real.forEach((b) => {
      const hay = `${b.role || ""} ${(b.specialties || []).join(" ")}`.toLowerCase();
      const score = patterns.reduce((acc, re) => acc + (re.test(hay) ? 1 : 0), 0);
      if (score > bestScore) {
        best = b;
        bestScore = score;
      }
    });
    return best;
  }

  function findNextSlotFor(service, barberId) {
    if (!service) return null;
    const dates = buildAvailableDates();
    const { openHour, closeHour, slotIntervalMinutes } = CFG.schedule;
    const todayIso = toISODate(new Date());
    for (const dt of dates) {
      const iso = toISODate(dt);
      for (let m = openHour * 60; m + service.duration <= closeHour * 60; m += slotIntervalMinutes) {
        if (!isSlotBusy(iso, m, service.duration, barberId)) {
          const hhmm = minutesToTime(m);
          const dayLabel = iso === todayIso ? "Hoy" : dt.toLocaleDateString("es-ES", { weekday: "short", day: "numeric" });
          return { iso, time: hhmm, label: `${dayLabel} · ${formatTime12(hhmm)}` };
        }
      }
    }
    return null;
  }

  function buildStyleRecommendation(choices) {
    let key = "fade";
    if (choices.focus === "color") key = "color";
    else if (choices.focus === "total") key = "vip";
    else if (choices.focus === "barba") key = choices.vibe === "elegante" && choices.time === "libre" ? "vip" : "barba";
    else if (choices.vibe === "elegante" && choices.time === "libre") key = "vip";
    else if (choices.vibe === "atrevido" && choices.time !== "rapido") key = "color";

    const service = pickStyleService(key);
    const barber = pickStyleBarber(key);
    const slot = service ? findNextSlotFor(service, barber ? barber.id : "cualquiera") : null;
    const reason = {
      fade: "Tu elección pide un corte limpio y versátil: degradado preciso y un acabado que aguanta semanas.",
      barba: "Tu barba es la protagonista: simetría, toalla caliente y sellado profesional.",
      vip: "Con tiempo y ganas de todo, el ritual completo es tu mejor versión.",
      color: "Un look con carácter editorial: color controlado y líneas de alta precisión."
    }[key];
    const code = [
      SF_LABELS.focus[choices.focus] || "—",
      SF_LABELS.time[choices.time] || "—",
      SF_LABELS.vibe[choices.vibe] || "—"
    ].join(" · ");
    return { key, service, barber, slot, reason, code };
  }

  function initStyleFinder() {
    const root = $("#styleFinder");
    if (!root || !CFG.services.length) return;
    const q = (sel) => root.querySelector(sel);
    const qa = (sel) => Array.from(root.querySelectorAll(sel));
    const stepEls = qa("[data-sf-step]");
    const labelEl = q("#sfStepLabel");
    const fillEl = q("#sfProgressFill");
    const resetBtn = q("#sfReset");
    const idleEl = q("#sfIdle");
    const resultEl = q("#sfResult");
    const frameEl = q(".sf-frame");
    const stageEl = q(".sf-stage");
    const stateEl = q("#sfTelemetryState");
    const codeEl = q("#sfTelemetryCode");

    const choices = { focus: null, time: null, vibe: null };
    let current = 0;
    let scanTimer = null;

    const setTelemetry = (state, code) => {
      if (stateEl) stateEl.textContent = state;
      if (codeEl && code !== undefined) codeEl.textContent = code;
    };

    const updateChrome = () => {
      if (labelEl) labelEl.textContent = `Paso 0${current + 1} / 03`;
      if (fillEl) fillEl.style.width = `${((current + 1) / 3) * 100}%`;
      stepEls.forEach((el, idx) => el.classList.toggle("is-active", idx === current));
      if (resetBtn) resetBtn.hidden = !Object.values(choices).some(Boolean);
    };

    const showStep = (idx) => {
      current = Math.max(0, Math.min(stepEls.length - 1, idx));
      updateChrome();
      setTelemetry("En espera", `SYS-0${current + 1}`);
    };

    const reset = () => {
      clearTimeout(scanTimer);
      choices.focus = choices.time = choices.vibe = null;
      qa(".sf-option").forEach((o) => o.classList.remove("is-selected"));
      frameEl?.classList.remove("is-scanning");
      if (resultEl) {
        resultEl.hidden = true;
        resultEl.innerHTML = "";
      }
      if (idleEl) idleEl.hidden = false;
      current = 0;
      updateChrome();
      setTelemetry("En espera", "SYS-01");
    };

    const renderResult = (rec) => {
      const s = rec.service;
      if (!s || !resultEl) return;
      const b = rec.barber;
      const bookUrl = `${getBookingHref()}?service=${encodeURIComponent(s.id)}${b ? `&barber=${encodeURIComponent(b.id)}` : ""}`;
      resultEl.innerHTML = `
        <div class="sf-result-media">
          <img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.name)}" loading="lazy" decoding="async" />
          <span class="sf-match-pill">${ICONS.spark} Match BarberKing</span>
          <span class="sf-result-badge">${escapeHtml(s.badge || "Recomendado")}</span>
        </div>
        <div class="sf-result-body">
          <span class="sf-result-cat">${escapeHtml(s.category || "Servicio")} · ${s.duration} min</span>
          <h3 class="sf-result-name">${escapeHtml(s.name)}</h3>
          <p class="sf-result-desc">${escapeHtml(s.description)}</p>
          <p class="sf-result-reason">${escapeHtml(rec.reason)}</p>
          <div class="sf-result-meta">
            <span class="sf-chip gold">${formatMoney(s.price)}</span>
            <span class="sf-chip">${ICONS.clock} ${s.duration} min</span>
            ${rec.slot ? `<span class="sf-chip">${ICONS.cal} Próximo: ${escapeHtml(rec.slot.label)}</span>` : ""}
          </div>
          ${
            b
              ? `<div class="sf-barber">
                  <img src="${escapeHtml(b.image)}" alt="${escapeHtml(b.name)}" loading="lazy" />
                  <div>
                    <small>Maestro sugerido</small>
                    <strong>${escapeHtml(b.name)}</strong>
                    <span>${escapeHtml(b.role || "")}</span>
                  </div>
                </div>`
              : ""
          }
          <div class="sf-result-actions">
            <a href="${bookUrl}" class="btn btn-gold">Reservar este estilo ${ICONS.arrowRight}</a>
            <button type="button" class="btn btn-glass" data-sf-restart>Probar otra combinación</button>
          </div>
        </div>`;
      resultEl.querySelector("[data-sf-restart]")?.addEventListener("click", reset);
    };

    const runAnalysis = () => {
      clearTimeout(scanTimer);
      frameEl?.classList.add("is-scanning");
      setTelemetry("Analizando…", "BK-SCAN");
      if (resultEl) resultEl.hidden = true;
      if (idleEl) idleEl.hidden = false;
      scanTimer = setTimeout(() => {
        const rec = buildStyleRecommendation(choices);
        renderResult(rec);
        frameEl?.classList.remove("is-scanning");
        if (idleEl) idleEl.hidden = true;
        if (resultEl) resultEl.hidden = false;
        if (labelEl) labelEl.textContent = "Análisis completo";
        if (fillEl) fillEl.style.width = "100%";
        if (resetBtn) resetBtn.hidden = false;
        setTelemetry("Match encontrado", rec.code);
        if (window.matchMedia("(max-width: 980px)").matches) {
          stageEl?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 850);
    };

    qa(".sf-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stepEl = btn.closest("[data-sf-step]");
        const group = stepEl?.dataset.sfGroup;
        if (!group) return;
        choices[group] = btn.dataset.sfValue;
        stepEl.querySelectorAll(".sf-option").forEach((o) => o.classList.toggle("is-selected", o === btn));
        const idx = stepEls.indexOf(stepEl);
        if (idx < stepEls.length - 1) {
          setTimeout(() => showStep(idx + 1), 160);
        } else {
          runAnalysis();
        }
      });
    });

    qa("[data-sf-back]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearTimeout(scanTimer);
        frameEl?.classList.remove("is-scanning");
        showStep(current - 1);
      });
    });

    resetBtn?.addEventListener("click", reset);
    reset();
  }

  // ── El Ritual (scroll narrativo) ─────────────────────────
  function initRitual() {
    const layout = $("[data-ritual]");
    if (!layout) return;
    const steps = Array.from(layout.querySelectorAll("[data-ritual-step]"));
    const imgs = Array.from(layout.querySelectorAll("[data-ritual-img]"));
    const segs = Array.from(layout.querySelectorAll("[data-ritual-seg]"));
    const numEl = $("#ritualNum");
    const labelEl = $("#ritualLabel");
    if (!steps.length) return;

    const setActive = (idx) => {
      steps.forEach((s, i) => s.classList.toggle("is-active", i === idx));
      imgs.forEach((img, i) => img.classList.toggle("is-active", i === idx));
      segs.forEach((seg, i) => seg.classList.toggle("is-done", i <= idx));
      if (numEl) numEl.textContent = String(idx + 1).padStart(2, "0");
      if (labelEl) labelEl.textContent = steps[idx].dataset.ritualLabel || "";
    };

    const pick = () => {
      const mid = window.innerHeight / 2;
      let best = 0;
      let bestDist = Infinity;
      steps.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      setActive(best);
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(pick, { threshold: [0.05, 0.25, 0.5, 0.75] });
      steps.forEach((s) => observer.observe(s));
      window.addEventListener("resize", pick, { passive: true });
    }
    setActive(0);
  }

  // ── Botones magnéticos (solo puntero fino) ────────────────
  function initMagnetic() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    $$(".hero-buttons .btn, .cta-band .btn, .ritual-step .btn, [data-magnetic]").forEach((el) => {
      if (el.dataset.magnetBound) return;
      el.dataset.magnetBound = "1";
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 10;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 8;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  function setupInteractions() {
    const revealEls = $$(".reveal");
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("in-view");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
      );
      revealEls.forEach((el) => observer.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("in-view"));
    }

    document.addEventListener("mousemove", (e) => {
      const card = e.target.closest?.(".spot-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });

    const hero = $("#inicio");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (hero && finePointer && !reduceMotion) {
      hero.addEventListener(
        "pointermove",
        (e) => {
          const r = hero.getBoundingClientRect();
          hero.style.setProperty("--hx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
          hero.style.setProperty("--hy", `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
        },
        { passive: true }
      );
    }

    const navbar = $("#navbar");
    const progressBar = $("#scrollProgress");
    const navLinks = $$(".nav-pill-menu a[data-nav]");
    const sections = ["servicios", "experiencia", "barberos", "resenas", "ubicacion", "faq"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const railLinks = $$(".section-rail a[data-rail]");
    const railSections = railLinks.map((a) => document.getElementById(a.dataset.rail)).filter(Boolean);

    let ticking = false;
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      navbar?.classList.toggle("scrolled", y > 28);
      const showFloating = y > 420;
      $("#floatingBookBtn")?.classList.toggle("visible", showFloating);
      $("#floatingWaBtn")?.classList.toggle("visible", showFloating);

      if (hero && !reduceMotion) {
        const shift = Math.min(y, window.innerHeight) * 0.16;
        hero.style.setProperty("--hero-parallax", `${shift.toFixed(1)}px`);
      }

      if (progressBar) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        progressBar.style.setProperty("--scroll", ratio.toFixed(4));
      }

      let currentId = "";
      let railId = "";
      const probe = y + window.innerHeight * 0.32;
      for (const sec of sections) {
        if (sec.offsetTop <= probe) currentId = sec.id;
      }
      for (const sec of railSections) {
        if (sec.offsetTop <= probe) railId = sec.id;
      }
      navLinks.forEach((link) => {
        const isActive = link.dataset.nav === currentId;
        link.classList.toggle("active", isActive);
        if (isActive) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      railLinks.forEach((link) => {
        const isActive = link.dataset.rail === railId;
        link.classList.toggle("is-active", isActive);
        if (isActive) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      ticking = false;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(onScroll);
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();

    const menuBtn = $("#mobileMenuBtn");
    const drawer = $("#mobileDrawer");
    const setDrawer = (open) => {
      if (!drawer) return;
      drawer.classList.toggle("open", open);
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      menuBtn?.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn?.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      document.body.style.overflow = open ? "hidden" : "";
    };
    menuBtn?.addEventListener("click", () => {
      setDrawer(!drawer.classList.contains("open"));
    });
    $("#mobileMenuClose")?.addEventListener("click", () => {
      setDrawer(false);
      menuBtn?.focus();
    });
    $$(".drawer-link, .drawer-cta").forEach((link) => {
      link.addEventListener("click", () => setDrawer(false));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setDrawer(false);
    });

    const dateStrip = $("#dateStrip");
    $("#dateScrollPrev")?.addEventListener("click", () => {
      dateStrip?.scrollBy({ left: -260, behavior: "smooth" });
    });
    $("#dateScrollNext")?.addEventListener("click", () => {
      dateStrip?.scrollBy({ left: 260, behavior: "smooth" });
    });

    $$(".step-tab").forEach((item) => {
      item.addEventListener("click", () => {
        const target = Number(item.dataset.step);
        if (target === 4 && !state.selectedTime) {
          showToast("Primero elige una fecha y horario disponible.");
          return;
        }
        goToStep(target);
      });
    });

    $$(".slot-period-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.slotPeriod = btn.dataset.period || "all";
        $$(".slot-period-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderTimeSlots();
      });
    });

    const savedChip = $("#savedProfileChip");
    if (savedChip) {
      try {
        const profile = JSON.parse(localStorage.getItem(CLIENT_PROFILE_KEY) || "null");
        if (profile && profile.name && profile.email) {
          savedChip.style.display = "inline-flex";
          savedChip.textContent = `Usar mis datos (${profile.name.split(" ")[0]})`;
          savedChip.addEventListener("click", () => {
            $("#clientName").value = profile.name || "";
            if (profile.country) $("#phoneCountry").value = profile.country;
            $("#clientPhone").value = profile.phone || "";
            $("#clientEmail").value = profile.email || "";
            showToast("Datos cargados en 1 clic.");
          });
        }
      } catch (_) {}
    }

    $("#nextToStep2")?.addEventListener("click", () => goToStep(2));
    $("#nextToStep3")?.addEventListener("click", () => goToStep(3));
    $("#nextToStep4")?.addEventListener("click", () => {
      if (!state.selectedDate || !state.selectedTime) {
        showToast("Selecciona un horario disponible para continuar.");
        return;
      }
      goToStep(4);
    });
    $$("[data-prev]").forEach((btn) => btn.addEventListener("click", () => goToStep(Number(btn.dataset.prev))));
    $("#bookingForm")?.addEventListener("submit", handleConfirmBooking);

    initMagnetic();
  }

  function applyQuerySelection() {
    if (!$("#bookingApp")) return;
    const params = new URLSearchParams(window.location.search);
    const serviceParam = params.get("service");
    const barberParam = params.get("barber");
    const dateParam = params.get("date");
    const timeParam = params.get("time");
    if (serviceParam && CFG.services.some((s) => s.id === serviceParam)) {
      state.selectedServiceId = serviceParam;
      state.step = 2;
    }
    if (barberParam && CFG.barbers.some((b) => b.id === barberParam)) {
      state.selectedBarberId = barberParam;
      state.step = 3;
    }
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      state.selectedDate = dateParam;
    }
    if (timeParam && /^\d{2}:\d{2}$/.test(timeParam)) {
      state.selectedTime = timeParam;
    }
  }

  function updateNextSlotWidget() {
    const slotEl = $("#dockNextSlot");
    const linkEl = $("#dockNextSlotLink");
    if (!slotEl) return;
    const dates = buildAvailableDates();
    const service = getSelectedService();
    if (!dates.length || !service) return;
    const { openHour, closeHour, slotIntervalMinutes } = CFG.schedule;
    const todayIso = toISODate(new Date());

    for (const dt of dates) {
      const iso = toISODate(dt);
      for (let m = openHour * 60; m + service.duration <= closeHour * 60; m += slotIntervalMinutes) {
        if (!isSlotBusy(iso, m, service.duration, "cualquiera")) {
          const hhmm = minutesToTime(m);
          const dayLabel = iso === todayIso ? "Hoy" : dt.toLocaleDateString("es-ES", { weekday: "short", day: "numeric" });
          slotEl.textContent = `${dayLabel} · ${formatTime12(hhmm)}`;
          if (linkEl) {
            linkEl.href = `${getBookingHref()}?date=${encodeURIComponent(iso)}&time=${encodeURIComponent(hhmm)}`;
          }
          return;
        }
      }
    }
  }

  async function init() {
    hydrateBranding();
    await detectBackend();
    // Rehidratar con los ajustes reales de D1 (teléfono, correo, dirección, horario).
    hydrateBranding();
    applyQuerySelection();
    renderServicesShowcase();
    initStyleFinder();
    renderBarbersShowcase();
    initRitual();
    renderBookingServices();
    renderBookingBarbers();
    renderDates();
    renderTimeSlots();
    updateSummary();
    updateNextSlotWidget();
    if ($("#bookingApp") && state.step > 1) {
      goToStep(state.step);
    }
    setupInteractions();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
