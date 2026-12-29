/**
 * ============================================================
 *  BARBERKING — ORQUESTADOR PRINCIPAL DEL SITIO Y RESERVAS
 * ============================================================
 */
(function (BK) {
  const {
    CFG, state, $, toISODate, formatTime12, minutesToTime,
    getSelectedService, getBookingHref, detectBackend,
    hydrateBranding, renderServicesShowcase, renderBarbersShowcase,
    renderBookingServices, renderBookingBarbers, buildAvailableDates,
    renderDates, isSlotBusy, renderTimeSlots, goToStep, updateSummary,
    initStyleFinder, initRitual, setupInteractions
  } = BK;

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

  document.addEventListener("DOMContentLoaded", init);
})(window.BKApp);