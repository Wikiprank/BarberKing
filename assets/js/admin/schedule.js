window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const { STORAGE_SETTINGS, state, $, $$, showToast, apiUrl, loadEffectiveConfig } = AD;

  const DAYS = [
    { id: 1, name: "Lunes" },
    { id: 2, name: "Martes" },
    { id: 3, name: "Miércoles" },
    { id: 4, name: "Jueves" },
    { id: 5, name: "Viernes" },
    { id: 6, name: "Sábado" },
    { id: 0, name: "Domingo" }
  ];

  const DEFAULT_SCHEDULE = {
    closedDays: [1],
    openHour: 10,
    closeHour: 21,
    slotIntervalMinutes: 45
  };

  function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function currentSchedule() {
    return { ...DEFAULT_SCHEDULE, ...(state.CFG?.schedule || {}) };
  }

  function parseClosedDays(raw) {
    let arr = raw;
    if (typeof raw === "string") {
      try { arr = JSON.parse(raw); } catch (_) { arr = []; }
    }
    if (!Array.isArray(arr)) arr = [];
    return [...new Set(arr.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
  }

  function scheduleFromRemote(remote) {
    const base = currentSchedule();
    return {
      closedDays: remote.closed_days_json !== undefined ? parseClosedDays(remote.closed_days_json) : base.closedDays,
      openHour: remote.open_hour !== undefined ? clampInt(remote.open_hour, 0, 23, base.openHour) : base.openHour,
      closeHour: remote.close_hour !== undefined ? clampInt(remote.close_hour, 1, 24, base.closeHour) : base.closeHour,
      slotIntervalMinutes: remote.slot_interval_minutes !== undefined
        ? clampInt(remote.slot_interval_minutes, 15, 240, base.slotIntervalMinutes)
        : base.slotIntervalMinutes
    };
  }

  function readScheduleForm() {
    const closedDays = [];
    for (const day of DAYS) {
      const box = $(`#schDay${day.id}`);
      if (box && !box.checked) closedDays.push(day.id);
    }
    return {
      closedDays,
      openHour: clampInt($("#schOpenHour")?.value, 0, 23, 10),
      closeHour: clampInt($("#schCloseHour")?.value, 1, 24, 21),
      slotIntervalMinutes: clampInt($("#schSlotInterval")?.value, 15, 240, 45)
    };
  }

  function generateHoursLabel(schedule) {
    const dayNamesShort = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const openDays = [];
    for (let i = 0; i < 7; i++) {
      if (!schedule.closedDays.includes(i)) openDays.push(i);
    }
    if (!openDays.length) return "Cerrado";
    if (openDays.length === 7) return "Todos los días";

    // Ordenar empezando por Lunes (1)
    const sorted = [...openDays].sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
    const isCont = sorted.every((d, i) => i === 0 || (d === 0 ? 7 : d) === (sorted[i - 1] === 0 ? 7 : sorted[i - 1]) + 1);

    const daysText = isCont
      ? `${dayNamesShort[sorted[0]]} – ${dayNamesShort[sorted[sorted.length - 1]]}`
      : sorted.map((d) => dayNamesShort[d]).join(", ");

    const fmt12 = (h) => {
      const hh = ((Math.round(Number(h) || 0) % 24) + 24) % 24;
      return `${hh % 12 || 12}:00 ${hh >= 12 ? "PM" : "AM"}`;
    };
    return `${daysText} · ${fmt12(schedule.openHour)} – ${fmt12(schedule.closeHour)}`;
  }

  function formatHour(hour) {
    const h = hour % 24;
    return `${String(h).padStart(2, "0")}:00`;
  }

  function renderPreview() {
    const preview = $("#schedulePreview");
    if (!preview) return;
    const s = readScheduleForm();
    const openDays = DAYS.filter((d) => !s.closedDays.includes(d.id)).map((d) => d.name);
    if (!openDays.length) {
      preview.textContent = "Marca al menos un día de trabajo.";
      return;
    }
    const closed = DAYS.filter((d) => s.closedDays.includes(d.id)).map((d) => d.name);
    const closedText = closed.length ? ` Cerrado: ${closed.join(", ")}.` : " Abierto todos los días.";
    preview.textContent = `Atiende ${openDays.join(", ")} de ${formatHour(s.openHour)} a ${formatHour(s.closeHour)}.${closedText} Turnos cada ${s.slotIntervalMinutes} min.`;
  }

  function hydrateScheduleForm(schedule = currentSchedule()) {
    for (const day of DAYS) {
      const box = $(`#schDay${day.id}`);
      if (box) box.checked = !schedule.closedDays.includes(day.id);
    }
    if ($("#schOpenHour")) $("#schOpenHour").value = clampInt(schedule.openHour, 0, 23, 10);
    if ($("#schCloseHour")) $("#schCloseHour").value = clampInt(schedule.closeHour, 1, 24, 21);
    if ($("#schSlotInterval")) $("#schSlotInterval").value = clampInt(schedule.slotIntervalMinutes, 15, 240, 45);
    renderPreview();
  }

  function persistLocalSchedule(schedule) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || "{}") || {}; } catch (_) { saved = {}; }
    saved.schedule = schedule;
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(saved));
    if (typeof loadEffectiveConfig === "function") state.CFG = loadEffectiveConfig();
    else if (state.CFG) state.CFG.schedule = { ...(state.CFG.schedule || {}), ...schedule };
  }

  async function loadSchedule() {
    if (!state.adminPin) return;
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/settings"), { headers: { "x-admin-pin": state.adminPin } });
        if (res.ok) {
          const data = await res.json();
          const schedule = scheduleFromRemote(data.settings || {});
          if (state.CFG) state.CFG.schedule = { ...(state.CFG.schedule || {}), ...schedule };
          hydrateScheduleForm(schedule);
          return;
        }
      } catch (_) {}
    }
    hydrateScheduleForm(currentSchedule());
  }

  async function saveSchedule(e) {
    e.preventDefault();
    const schedule = readScheduleForm();
    const closedDaysText = schedule.closedDays.length ? schedule.closedDays.join(", ") : "ninguno";
    if (schedule.closedDays.length >= 7) {
      showToast("Debe haber al menos un día de trabajo.");
      return;
    }
    if (schedule.closeHour <= schedule.openHour) {
      showToast("La hora de cierre debe ser posterior a la de apertura.");
      return;
    }
    persistLocalSchedule(schedule);
    hydrateScheduleForm(schedule);

    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/settings"), {
          method: "PUT",
          headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
          body: JSON.stringify({
            open_hour: String(schedule.openHour),
            close_hour: String(schedule.closeHour),
            slot_interval_minutes: String(schedule.slotIntervalMinutes),
            closed_days_json: JSON.stringify(schedule.closedDays),
            hours_label: generateHoursLabel(schedule)
          })
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          showToast(data.error || "No se pudieron guardar los horarios en la base de datos.");
          return;
        }
        showToast(`Horarios guardados: abierto de ${formatHour(schedule.openHour)} a ${formatHour(schedule.closeHour)} (cerrado: ${closedDaysText}).`);
      } catch (_) {
        showToast("Guardado en este dispositivo. No se pudo sincronizar con la base de datos.");
        return;
      }
    } else {
      showToast("Horarios guardados en este dispositivo.");
    }
    AD.hydrateSettingsForm?.();
  }

  function bindScheduleEvents() {
    const form = $("#scheduleForm");
    if (!form) return;
    form.addEventListener("submit", saveSchedule);
    for (const day of DAYS) {
      const box = $(`#schDay${day.id}`);
      if (box) box.addEventListener("change", renderPreview);
    }
    ["#schOpenHour", "#schCloseHour", "#schSlotInterval"].forEach((sel) => {
      const input = $(sel);
      if (input) input.addEventListener("input", renderPreview);
    });
    renderPreview();
  }

  Object.assign(AD, {
    hydrateScheduleForm, loadSchedule, saveSchedule, bindScheduleEvents, renderSchedulePreview: renderPreview
  });
})(window.BKAdmin);
