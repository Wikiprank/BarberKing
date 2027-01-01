window.BKApp = window.BKApp || {};
(function (BK) {
  const {
    ICONS, CFG, state, CLIENT_PROFILE_KEY, $, $$,
    cleanDigits, escapeHtml, showToast, formatMoney, toISODate,
    formatDateES, formatTime12, timeToMinutes, minutesToTime, generateCode,
    getSelectedService, getSelectedBarber, getLocationCoords, buildMapsUrl, apiUrl, refreshBookings
  } = BK;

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
      const targetLeft = activeChip.offsetLeft - Math.max(0, (strip.clientWidth - activeChip.offsetWidth) / 2);
      strip.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    }
  }

  function isSlotBusy(dateIso, startMins, durationMins, barberId) {
    if (!dateIso) return false;
    const endMins = startMins + durationMins;
    const realBarbers = CFG.barbers.filter((b) => b.id !== "cualquiera");
    const now = new Date();
    if (dateIso === toISODate(now)) {
      if (startMins < now.getHours() * 60 + now.getMinutes() + 20) return true;
    }
    const activeOnDate = state.existingBookings.filter(
      (b) => b && b.date === dateIso && b.time && b.status !== "cancelada"
    );
    const overlaps = (bk) => {
      const bs = timeToMinutes(bk.time);
      const be = bs + (bk.duration || 45);
      return startMins < be && endMins > bs;
    };
    const isBlocked = (barber) => (state.timeOffBlocks || []).some((bl) => {
      if (bl.barberId !== "*" && bl.barberId !== barber) return false;
      if (dateIso < bl.startDate || dateIso > bl.endDate) return false;
      if (bl.allDay || !bl.startTime || !bl.endTime) return true;
      const bs = timeToMinutes(bl.startTime);
      const be = timeToMinutes(bl.endTime);
      return startMins < be && endMins > bs;
    });
    if (barberId === "cualquiera") {
      return realBarbers.every((rb) =>
        isBlocked(rb.id) || activeOnDate.some((bk) => bk.barberId === rb.id && overlaps(bk))
      );
    }
    if (isBlocked(barberId)) return true;
    return activeOnDate.some((bk) => bk.barberId === barberId && overlaps(bk));
  }

  function renderTimeSlots() {
    const grid = $("#slotsGrid");
    const emptyBox = $("#slotsEmptyBanner");
    const countEl = $("#slotsFreeCount");
    const service = getSelectedService();
    if (!grid || !service || !state.selectedDate) return;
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
    const prevStep = state.step;
    state.step = stepNum;
    $$(".step-tab").forEach((el) => {
      const n = Number(el.dataset.step);
      el.classList.toggle("active", n === stepNum);
      el.classList.toggle("done", n < stepNum);
    });
    $$(".step-panel").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.panel) === stepNum);
    });
    if (prevStep !== stepNum) {
      const shell = $("#bookingApp");
      if (shell) {
        const top = shell.getBoundingClientRect().top + window.scrollY - 88;
        if (window.scrollY > top + 20 || window.innerWidth <= 920) {
          window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        }
      }
    }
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
    const btn = $("#confirmBookingBtn");
    if (btn && btn.disabled) return;
    const errBox = $("#formError");
    errBox.style.display = "none";

    const showFormErr = (msg) => {
      errBox.textContent = msg;
      errBox.style.display = "block";
      errBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
      showToast(msg);
    };

    if (!state.backendAvailable && typeof BK.detectBackend === "function") {
      await BK.detectBackend();
    }

    if (!state.backendAvailable) {
      showFormErr("Sin conexión con la base de datos. Verifica tu internet e intenta de nuevo.");
      return;
    }

    if (!state.selectedDate || !state.selectedTime) {
      goToStep(3);
      showToast("Selecciona una fecha y horario disponible.");
      return;
    }

    const clientName = $("#clientName").value.trim();
    const country = $("#phoneCountry").value;
    let rawPhone = cleanDigits($("#clientPhone").value);
    if (rawPhone.startsWith("0") && rawPhone.length >= 10) {
      rawPhone = rawPhone.slice(1);
    }
    const clientEmail = $("#clientEmail").value.trim();
    const notes = $("#clientNotes").value.trim();

    if (clientName.length < 3) {
      showFormErr("Por favor escribe tu nombre y apellido.");
      return;
    }
    if (rawPhone.length < 7) {
      showFormErr("Ingresa un número de WhatsApp válido (mínimo 7 dígitos).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
      showFormErr("Ingresa un correo electrónico válido.");
      return;
    }

    const service = getSelectedService();
    if (!service) {
      goToStep(1);
      showToast("Selecciona un servicio para continuar.");
      return;
    }
    let barber = getSelectedBarber();
    if (!barber || barber.id === "cualquiera") {
      const reals = CFG.barbers.filter((b) => b.id !== "cualquiera");
      barber = reals.find((rb) => !isSlotBusy(state.selectedDate, timeToMinutes(state.selectedTime), service.duration, rb.id)) || reals[0] || barber;
    }

    const clientPhone = rawPhone.startsWith(country) ? rawPhone : `${country}${rawPhone}`;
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

  Object.assign(BK, {
    renderBookingServices, renderBookingBarbers, buildAvailableDates,
    renderDates, isSlotBusy, renderTimeSlots, goToStep, updateSummary,
    handleConfirmBooking
  });
})(window.BKApp);