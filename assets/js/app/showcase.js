window.BKApp = window.BKApp || {};
(function (BK) {
  const {
    ICONS, CFG, state, $, $$, cleanDigits, escapeHtml,
    formatMoney, getAdminHref, getBookingHref
  } = BK;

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
          BK.updateSummary();
          BK.goToStep(2);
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
          BK.updateSummary();
          BK.goToStep(3);
          $("#agendar")?.scrollIntoView({ behavior: "smooth" });
        } else {
          window.location.href = `${getBookingHref()}?barber=${encodeURIComponent(barberId)}`;
        }
      });
    });
  }


  Object.assign(BK, {
    hydrateBranding,
    renderServicesShowcase,
    renderBarbersShowcase
  });
})(window.BKApp);