window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const { ICON_EMPTY, state, $, $$, cleanDigits, escapeHtml, showToast, apiUrl } = AD;
  const STORAGE_CUSTOM = "barberking_custom_reminders_v1";
  let selectedWeeks = 0;

  const STATUS = {
    pending: { label: "Programado", cls: "badge-ready" },
    sent:    { label: "Enviado", cls: "badge-sent" },
    failed:  { label: "Fallido", cls: "badge-err" },
    cancelled: { label: "Cancelado", cls: "badge-err" }
  };

  function shopOffset() {
    return Number(state.reminderSettings?.timezoneOffsetMinutes ?? -240);
  }

  function toLocalDisplay(iso) {
    if (!iso) return "—";
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return String(iso);
    return new Date(ms + shopOffset() * 60000).toLocaleString("es-ES", {
      timeZone: "UTC", weekday: "short", day: "2-digit", month: "short",
      hour: "2-digit", minute: "2-digit"
    });
  }

  function computeDueAt() {
    const dateVal = $("#crDate")?.value || "";
    if (dateVal) {
      const utcMs = Date.parse(`${dateVal}:00Z`) - shopOffset() * 60000;
      return Number.isFinite(utcMs) ? new Date(utcMs).toISOString() : null;
    }
    const days = Number($("#crDays")?.value || 0);
    if (days > 0) return new Date(Date.now() + days * 86400000).toISOString();
    if (selectedWeeks > 0) return new Date(Date.now() + selectedWeeks * 7 * 86400000).toISOString();
    return null;
  }

  function updatePreview() {
    const el = $("#crPreview");
    if (!el) return;
    const due = computeDueAt();
    el.textContent = due ? `Se enviará el ${toLocalDisplay(due)} (hora local del local).` : "Elige un plazo o una fecha para ver cuándo se enviará.";
  }

  function renderCustomReminders() {
    const tbody = $("#customRemindersBody");
    if (!tbody) return;
    const list = state.customReminders || [];
    if (!list.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5"><div class="empty-state">
        <span class="empty-icon">${ICON_EMPTY}</span>
        <strong>Sin recordatorios personalizados</strong>
        <p>Programa un aviso a 1, 2, 3 semanas o una fecha exacta para cualquier cliente.</p>
      </div></td></tr>`;
      return;
    }
    tbody.innerHTML = list.map((r) => {
      const st = STATUS[r.status] || { label: r.status, cls: "badge-ready" };
      const open = r.status !== "sent" && r.status !== "cancelled";
      const actions = [];
      if (open) {
        actions.push(`<button type="button" class="icon-btn wa" data-cr-send="${escapeHtml(r.id)}">Enviar ahora</button>`);
      }
      if (r.status === "cancelled" || r.status === "failed") {
        actions.push(`<button type="button" class="icon-btn" data-cr-status="${escapeHtml(r.id)}|pending">Reactivar</button>`);
      } else if (r.status === "pending") {
        actions.push(`<button type="button" class="icon-btn danger" data-cr-status="${escapeHtml(r.id)}|cancelled">Cancelar</button>`);
      }
      actions.push(`<button type="button" class="icon-btn danger" data-cr-delete="${escapeHtml(r.id)}">Eliminar</button>`);
      return `<tr>
        <td><strong>${escapeHtml(r.client_name)}</strong><div class="cell-sub">+${escapeHtml(r.client_phone)}</div></td>
        <td><span class="code-pill">${escapeHtml(toLocalDisplay(r.due_at))}</span>${r.note ? `<div class="cell-sub dim">${escapeHtml(r.note)}</div>` : ""}</td>
        <td class="cell-sub" title="${escapeHtml(r.message || "")}">${escapeHtml(String(r.message || "").slice(0, 90))}${String(r.message || "").length > 90 ? "…" : ""}</td>
        <td><span class="mini-pill ${st.cls}">${escapeHtml(st.label)}</span></td>
        <td><div class="actions-cell">${actions.join("")}</div></td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-cr-status]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const [id, status] = btn.dataset.crStatus.split("|");
        updateCustomReminder(id, { status });
      })
    );
    tbody.querySelectorAll("[data-cr-delete]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (confirm("¿Eliminar este recordatorio personalizado?")) deleteCustomReminder(btn.dataset.crDelete);
      })
    );
    tbody.querySelectorAll("[data-cr-send]").forEach((btn) =>
      btn.addEventListener("click", () => sendCustomReminderNow(btn.dataset.crSend))
    );
  }

  async function loadCustomReminders() {
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/custom-reminders"), { headers: { "x-admin-pin": state.adminPin } });
        if (res.ok) state.customReminders = (await res.json()).reminders || [];
      } catch (_) {}
    } else {
      try { state.customReminders = JSON.parse(localStorage.getItem(STORAGE_CUSTOM) || "[]"); }
      catch (_) { state.customReminders = []; }
    }
    renderCustomReminders();
  }

  async function createCustomReminder(data) {
    if (state.backendAvailable) {
      const res = await fetch(apiUrl("/api/custom-reminders"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
        body: JSON.stringify(data)
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "No se pudo programar el recordatorio");
    } else {
      const list = state.customReminders || [];
      const name = data.clientName.split(/\s+/)[0];
      list.unshift({
        id: `local-${Date.now()}`,
        client_name: data.clientName,
        client_phone: data.clientPhone,
        message: data.message || `Hola ${name} 👋 Te recordamos tu próximo corte.`,
        due_at: data.dueAt,
        status: "pending",
        note: "Guardado en este dispositivo"
      });
      state.customReminders = list;
      localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(list));
    }
    showToast("Recordatorio personalizado programado.");
    await loadCustomReminders();
  }

  async function updateCustomReminder(id, payload) {
    if (state.backendAvailable) {
      await fetch(apiUrl(`/api/custom-reminders/${encodeURIComponent(id)}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
        body: JSON.stringify(payload)
      });
    } else {
      state.customReminders = (state.customReminders || []).map((r) => r.id === id ? { ...r, ...payload } : r);
      localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(state.customReminders));
    }
    showToast(payload.status === "cancelled" ? "Recordatorio cancelado." : "Recordatorio reactivado.");
    await loadCustomReminders();
  }

  async function deleteCustomReminder(id) {
    if (state.backendAvailable) {
      await fetch(apiUrl(`/api/custom-reminders/${encodeURIComponent(id)}`), {
        method: "DELETE", headers: { "x-admin-pin": state.adminPin }
      });
    } else {
      state.customReminders = (state.customReminders || []).filter((r) => r.id !== id);
      localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(state.customReminders));
    }
    showToast("Recordatorio eliminado.");
    await loadCustomReminders();
  }

  async function sendCustomReminderNow(id) {
    if (!state.backendAvailable) {
      showToast("Conecta Cloudflare D1 para enviar por WAHA automáticamente.");
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/custom-reminders/${encodeURIComponent(id)}/send`), {
        method: "POST", headers: { "x-admin-pin": state.adminPin }
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "No se pudo enviar");
      showToast("Recordatorio enviado por WAHA.");
      await loadCustomReminders();
    } catch (err) {
      showToast("Error WAHA: " + (err.message || err));
    }
  }

  function bindCustomReminderEvents() {
    $$("[data-cr-weeks]").forEach((btn) =>
      btn.addEventListener("click", () => {
        selectedWeeks = Number(btn.dataset.crWeeks || 0);
        $("#crDays").value = "";
        $("#crDate").value = "";
        $$("[data-cr-weeks]").forEach((b) => b.classList.toggle("active", b === btn));
        updatePreview();
      })
    );
    $("#crDays")?.addEventListener("input", () => {
      selectedWeeks = 0;
      $("#crDate").value = "";
      $$("[data-cr-weeks]").forEach((b) => b.classList.remove("active"));
      updatePreview();
    });
    $("#crDate")?.addEventListener("input", () => {
      selectedWeeks = 0;
      $("#crDays").value = "";
      $$("[data-cr-weeks]").forEach((b) => b.classList.remove("active"));
      updatePreview();
    });
    $("#customReminderForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const clientName = $("#crName").value.trim();
      const clientPhone = cleanDigits($("#crPhone").value);
      const dueAt = computeDueAt();
      if (!clientName || !/^\d{8,15}$/.test(clientPhone)) {
        showToast("Escribe el nombre y un WhatsApp válido con código de país.");
        return;
      }
      if (!dueAt) {
        showToast("Elige un plazo (1, 2, 3 semanas…) o una fecha exacta.");
        return;
      }
      try {
        await createCustomReminder({
          clientName, clientPhone, dueAt, message: $("#crMessage").value.trim()
        });
        $("#customReminderForm").reset();
        selectedWeeks = 0;
        $$("[data-cr-weeks]").forEach((b) => b.classList.remove("active"));
        updatePreview();
      } catch (err) {
        showToast(err.message || "Error al programar.");
      }
    });
  }

  Object.assign(AD, {
    loadCustomReminders, renderCustomReminders, bindCustomReminderEvents,
    sendCustomReminderNow
  });
})(window.BKAdmin);
