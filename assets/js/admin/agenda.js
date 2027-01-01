window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const {
    ICON_EMPTY, state, $, escapeHtml, showToast, apiUrl,
    formatTime12, formatDateShort
  } = AD;

  const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  let weekStart = startOfWeek(new Date());
  let agendaBookings = [];
  let blocks = [];
  let agendaLoading = false;
  let agendaError = "";
  let initialized = false;

  function pad(n) { return String(n).padStart(2, "0"); }
  function isoDay(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function parseIso(s) {
    const [y, m, d] = String(s || "").split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }
  function addDays(d, n) {
    const out = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
    return out;
  }
  function startOfWeek(d) {
    const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const wd = (copy.getDay() + 6) % 7; // lunes = 0
    return addDays(copy, -wd);
  }
  function dayRangeLabel(start) {
    const end = addDays(start, 6);
    const optsLong = { month: "long", year: "numeric" };
    const a = start.toLocaleDateString("es-ES", optsLong);
    const b = end.toLocaleDateString("es-ES", optsLong);
    return a === b ? a.charAt(0).toUpperCase() + a.slice(1) : `${start.getDate()} ${start.toLocaleDateString("es-ES", { month: "short" })} – ${end.getDate()} ${end.toLocaleDateString("es-ES", { month: "short", year: "numeric" })}`;
  }

  function barberName(id) {
    if (id === "*" || id === "all") return "Todo el equipo";
    const list = state.barbers?.length ? state.barbers : (state.CFG?.barbers || []);
    const hit = list.find((b) => b.id === id);
    return hit ? hit.name : id;
  }

  function fillBarberSelects() {
    const list = (state.barbers?.length ? state.barbers : (state.CFG?.barbers || []))
      .filter((b) => b.id !== "cualquiera");
    const filter = $("#agendaBarberFilter");
    if (filter) {
      const current = filter.value || "todos";
      filter.innerHTML = `<option value="todos">Todos</option>` +
        list.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join("");
      filter.value = list.some((b) => b.id === current) ? current : "todos";
    }
    const toBarber = $("#toBarber");
    if (toBarber) {
      const current = toBarber.value || "*";
      toBarber.innerHTML = `<option value="*">Todo el equipo</option>` +
        list.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join("");
      toBarber.value = list.some((b) => b.id === current) ? current : "*";
    }
  }

  function blockMatchesDay(block, dateIso) {
    return block && block.startDate <= dateIso && block.endDate >= dateIso;
  }

  async function loadAgenda() {
    if (!state.backendAvailable) {
      agendaError = "Conecta Cloudflare D1 para ver la agenda semanal y los bloqueos.";
      agendaBookings = [];
      blocks = [];
      renderAgenda();
      renderTimeOff();
      return;
    }
    agendaLoading = true;
    agendaError = "";
    const from = isoDay(weekStart);
    const to = isoDay(addDays(weekStart, 6));
    try {
      const headers = { "x-admin-pin": state.adminPin };
      const [bkRes, toRes] = await Promise.all([
        fetch(apiUrl(`/api/bookings?from=${from}&to=${to}&limit=500`), { headers }),
        fetch(apiUrl("/api/time-off"), { headers })
      ]);
      if (bkRes.status === 401 || toRes.status === 401) { AD.logout?.(); throw new Error("PIN incorrecto."); }
      if (!bkRes.ok) throw new Error("No se pudieron cargar las citas de la semana");
      if (!toRes.ok) throw new Error("No se pudieron cargar los bloqueos (aplica la migración 0011)");
      const bkData = await bkRes.json();
      const toData = await toRes.json();
      agendaBookings = bkData.bookings || [];
      blocks = toData.blocks || [];
    } catch (err) {
      agendaError = err.message || "No se pudo cargar la agenda.";
      agendaBookings = [];
    } finally {
      agendaLoading = false;
    }
    renderAgenda();
    renderTimeOff();
  }

  function renderAgenda() {
    const wrap = $("#agendaWeek");
    if (!wrap) return;
    fillBarberSelects();
    const range = $("#agendaRangeLabel");
    const from = isoDay(weekStart);
    const to = isoDay(addDays(weekStart, 6));
    if (range) range.textContent = dayRangeLabel(weekStart);

    if (!state.backendAvailable || agendaError) {
      wrap.innerHTML = `<div class="empty-state agenda-empty"><span class="empty-icon">${ICON_EMPTY}</span>
        <strong>${agendaLoading ? "Cargando agenda…" : "Agenda no disponible"}</strong>
        <p>${escapeHtml(agendaError || "Conecta el backend para ver la semana.")}</p></div>`;
      return;
    }

    const todayIso = isoDay(new Date());
    const filterBarber = $("#agendaBarberFilter")?.value || "todos";
    const days = [];
    for (let i = 0; i < 7; i++) days.push(addDays(weekStart, i));

    wrap.innerHTML = days.map((day, idx) => {
      const dateIso = isoDay(day);
      const dayBookings = agendaBookings
        .filter((b) => b.date === dateIso)
        .filter((b) => filterBarber === "todos" || b.barberId === filterBarber)
        .sort((a, b) => String(a.time).localeCompare(String(b.time)));
      const dayBlocks = blocks.filter((bl) => blockMatchesDay(bl, dateIso) && (filterBarber === "todos" || bl.barberId === "*" || bl.barberId === filterBarber));

      const items = dayBookings.map((b) => {
        const statusCls = b.status === "completada" ? "completed" : b.status === "cancelada" ? "cancelled" : "confirmed";
        const canComplete = b.status !== "completada" && b.status !== "cancelada";
        const canCancel = b.status !== "cancelada";
        const waUrl = AD.buildWALink(b.clientPhone, `Hola ${b.clientName}, te recordamos tu cita ${b.code} en ${state.CFG.brandName}: ${b.serviceName} con ${b.barberName} el ${formatDateShort(b.date)} a las ${formatTime12(b.time)}.`);
        return `<article class="agenda-item ${statusCls}" data-bk="${escapeHtml(b.id)}">
          <div class="agenda-item-top">
            <strong class="agenda-time">${formatTime12(b.time)}</strong>
            <span class="badge-status ${b.status === "completada" ? "badge-sent" : b.status === "cancelada" ? "badge-err" : "badge-ready"}">${escapeHtml(b.status)}</span>
          </div>
          <div class="agenda-client">${escapeHtml(b.clientName)}</div>
          <div class="cell-sub">${escapeHtml(b.serviceName)} · ${escapeHtml(b.barberName)}</div>
          <div class="agenda-item-actions">
            <a href="${waUrl}" target="_blank" rel="noopener" class="icon-btn wa" title="WhatsApp al cliente">WA</a>
            ${canComplete ? `<button type="button" class="icon-btn" data-agenda-status="${escapeHtml(b.id)}|completada" title="Marcar como completada">✓</button>` : ""}
            ${canCancel
              ? `<button type="button" class="icon-btn danger" data-agenda-status="${escapeHtml(b.id)}|cancelada" title="Cancelar cita">✕</button>`
              : `<button type="button" class="icon-btn" data-agenda-status="${escapeHtml(b.id)}|confirmada" title="Reactivar cita">↺</button>`}
            <button type="button" class="icon-btn" data-agenda-reschedule="${escapeHtml(b.id)}" title="Reprogramar fecha u hora">↻</button>
          </div>
        </article>`;
      }).join("");

      const blockHtml = dayBlocks.map((bl) => `<div class="agenda-block" title="${escapeHtml(bl.reason || "Bloqueado")}">
          <strong>Bloqueo</strong> ${bl.barberId === "*" ? "Todo el equipo" : escapeHtml(barberName(bl.barberId))}
          ${bl.allDay ? `<span class="cell-sub">Todo el día</span>` : `<span class="cell-sub">${escapeHtml(bl.startTime)}–${escapeHtml(bl.endTime)}</span>`}
          ${bl.reason ? `<span class="cell-sub">${escapeHtml(bl.reason)}</span>` : ""}
        </div>`).join("");

      const isToday = dateIso === todayIso;
      return `<section class="agenda-day${isToday ? " is-today" : ""}${dateIso < todayIso ? " is-past" : ""}" data-date="${dateIso}">
        <header class="agenda-day-head">
          <span class="agenda-dow">${DAY_NAMES[idx]}</span>
          <strong>${day.getDate()}</strong>
          <span class="cell-sub">${day.toLocaleDateString("es-ES", { month: "short" })}</span>
          ${isToday ? `<span class="agenda-today-tag">Hoy</span>` : ""}
        </header>
        <div class="agenda-day-body">
          ${blockHtml}
          ${items || (dayBlocks.length ? "" : `<p class="agenda-empty-day">Sin citas</p>`)}
        </div>
      </section>`;
    }).join("");

    wrap.dataset.range = `${from}|${to}`;
    bindAgendaItemEvents(wrap);
  }

  function bindAgendaItemEvents(wrap) {
    wrap.querySelectorAll("[data-agenda-status]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const [id, st] = btn.dataset.agendaStatus.split("|");
        await AD.updateBookingStatus(id, st);
        await loadAgenda();
      })
    );
    wrap.querySelectorAll("[data-agenda-reschedule]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const id = btn.dataset.agendaReschedule;
        const booking = agendaBookings.find((b) => b.id === id);
        if (!booking) return;
        const newDate = prompt("Nueva fecha (AAAA-MM-DD):", booking.date);
        if (!newDate) return;
        const newTime = prompt("Nueva hora (HH:MM, 24 h):", booking.time);
        if (!newTime) return;
        try {
          const res = await fetch(apiUrl(`/api/bookings/${encodeURIComponent(id)}`), {
            method: "PATCH",
            headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
            body: JSON.stringify({ date: newDate.trim(), time: newTime.trim() })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "No se pudo reprogramar la cita");
          showToast("Cita reprogramada.");
          await AD.loadBookings();
          await AD.loadReminders();
          await AD.loadPayroll();
          await loadAgenda();
        } catch (err) {
          showToast("Error: " + (err.message || err));
        }
      })
    );
  }

  function renderTimeOff() {
    const tbody = $("#timeOffBody");
    if (!tbody) return;
    fillBarberSelects();
    if (!state.backendAvailable) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5"><div class="empty-state"><span class="empty-icon">${ICON_EMPTY}</span>
        <strong>Sin conexión</strong><p>Los bloqueos se guardan en Cloudflare D1.</p></div></td></tr>`;
      return;
    }
    if (!blocks.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5"><div class="empty-state"><span class="empty-icon">${ICON_EMPTY}</span>
        <strong>Sin bloqueos registrados</strong><p>Añade vacaciones o bloqueos por horas para que no se puedan reservar esas fechas.</p></div></td></tr>`;
      return;
    }
    const sorted = blocks.slice().sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
    tbody.innerHTML = sorted.map((bl) => {
      const range = bl.startDate === bl.endDate ? bl.startDate : `${bl.startDate} → ${bl.endDate}`;
      const time = bl.allDay ? "Todo el día" : `${bl.startTime}–${bl.endTime}`;
      return `<tr>
        <td><strong>${escapeHtml(barberName(bl.barberId))}</strong></td>
        <td><span class="code-pill">${escapeHtml(range)}</span></td>
        <td>${escapeHtml(time)}</td>
        <td class="cell-sub">${escapeHtml(bl.reason || "—")}</td>
        <td><button type="button" class="icon-btn danger" data-timeoff-del="${escapeHtml(bl.id)}">Eliminar</button></td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-timeoff-del]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("¿Eliminar este bloqueo de la agenda?")) return;
        try {
          const res = await fetch(apiUrl(`/api/time-off/${encodeURIComponent(btn.dataset.timeoffDel)}`), {
            method: "DELETE",
            headers: { "x-admin-pin": state.adminPin }
          });
          if (!res.ok) throw new Error("No se pudo eliminar el bloqueo");
          showToast("Bloqueo eliminado.");
          await loadAgenda();
        } catch (err) {
          showToast("Error: " + (err.message || err));
        }
      })
    );
  }

  function toggleTimeInputs() {
    const allDay = $("#toAllDay")?.checked !== false;
    document.querySelectorAll("[data-to-time]").forEach((el) => { el.style.display = allDay ? "none" : ""; });
  }

  function setWeek(date) {
    weekStart = startOfWeek(parseIso(isoDay(date)));
    loadAgenda();
  }

  async function createTimeOff(e) {
    e.preventDefault();
    if (!state.backendAvailable) { showToast("Conecta Cloudflare D1 para guardar bloqueos."); return; }
    const allDay = $("#toAllDay")?.checked !== false;
    const startDate = $("#toStart")?.value;
    const endDate = $("#toEnd")?.value || startDate;
    const payload = {
      barberId: $("#toBarber")?.value || "*",
      startDate,
      endDate,
      allDay,
      startTime: allDay ? "" : ($("#toStartTime")?.value || ""),
      endTime: allDay ? "" : ($("#toEndTime")?.value || ""),
      reason: $("#toReason")?.value.trim() || ""
    };
    if (!startDate) { showToast("Elige la fecha de inicio del bloqueo."); return; }
    if (!allDay && (!payload.startTime || !payload.endTime)) {
      showToast("Indica hora de inicio y fin, o marca «Todo el día».");
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/time-off"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar el bloqueo");
      showToast("Bloqueo guardado: esas fechas ya no están disponibles para reservar.");
      $("#toReason").value = "";
      await loadAgenda();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  function bindAgendaEvents() {
    if (initialized) return;
    initialized = true;
    $("#agendaPrev")?.addEventListener("click", () => setWeek(addDays(weekStart, -7)));
    $("#agendaNext")?.addEventListener("click", () => setWeek(addDays(weekStart, 7)));
    $("#agendaToday")?.addEventListener("click", () => setWeek(new Date()));
    $("#agendaBarberFilter")?.addEventListener("change", renderAgenda);
    $("#toAllDay")?.addEventListener("change", toggleTimeInputs);
    $("#timeOffForm")?.addEventListener("submit", createTimeOff);
    toggleTimeInputs();
  }

  Object.assign(AD, { loadAgenda, renderAgenda, loadTimeOff: loadAgenda, renderTimeOff, bindAgendaEvents });
})(window.BKAdmin);
