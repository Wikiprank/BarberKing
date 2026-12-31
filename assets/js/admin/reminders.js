window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const {
    DEFAULT_REMINDERS, REMINDER_STATUS, ICON_EMPTY, state, $, $$,
    escapeHtml, showToast, apiUrl, formatTime12, formatDateShort
  } = AD;

  function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function getReminderCfg() {
    return { ...DEFAULT_REMINDERS, ...(state.CFG.reminders || {}) };
  }

  function formatReminderDate(value) {
    if (!value) return "—";
    let s = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(" ", "T") + "Z";
    const dt = new Date(s);
    if (Number.isNaN(dt.getTime())) return String(value);
    return dt.toLocaleString("es-ES", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function truncateText(str, max) {
    const s = String(str || "");
    return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
  }

  async function loadReminders() {
    if (!state.backendAvailable) {
      state.remindersAvailable = false;
      state.allReminders = [];
      state.reminderSettings = null;
      renderReminders();
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/reminders"), { headers: { "x-admin-pin": state.adminPin } });
      if (res.status === 401) { AD.logout?.(); throw new Error("PIN incorrecto."); }
      if (!res.ok) throw new Error("No se pudieron cargar los recordatorios.");
      const data = await res.json();
      state.allReminders = data.reminders || [];
      state.reminderSettings = data.reminderSettings || null;
      state.remindersAvailable = true;
    } catch (_) {
      state.allReminders = [];
      state.reminderSettings = null;
      state.remindersAvailable = false;
    }
    renderReminders();
  }

  function renderReminders() {
    const tbody = $("#remindersTableBody");
    const info = $("#reminderInfo");
    const tabCount = $("#tabRemindersCount");
    if (!tbody) return;

    const activeCount = state.allReminders.filter((r) => r.status === "pending" || r.status === "ready").length;
    if (tabCount) tabCount.textContent = String(activeCount);

    if (info) {
      if (!state.backendAvailable) {
        info.textContent = "Los recordatorios automáticos se procesan en Cloudflare. Conecta el panel con el Worker y D1 para verlos y enviarlos.";
      } else if (!state.remindersAvailable) {
        info.textContent = "No se pudo consultar la tabla de recordatorios. Verifica que la migración de D1 esté aplicada.";
      } else {
        const s = state.reminderSettings || {};
        const apptLabel = s.appointmentEnabled
          ? (Number(s.leadMinutes) > 0 ? `activado, ${s.leadMinutes} min antes` : "activado, a la hora exacta")
          : "desactivado";
        const hairLabel = s.haircutEnabled
          ? `activado, ${s.haircutDays} días después a las ${String(s.haircutHour).padStart(2, "0")}:00`
          : "desactivado";
        const tz = Number(s.timezoneOffsetMinutes || 0) / 60;
        const tzLabel = tz === 0 ? "UTC" : `UTC${tz > 0 ? "+" : ""}${tz}`;
        const readyCount = state.allReminders.filter((r) => r.status === "ready").length;
        const readyNote = s.wahaEnabled
          ? ` · WhatsApp automático (WAHA) activo, igual que en la agenda: los avisos se envían solos, o puedes enviarlos ahora con «Enviar WAHA».`
          : readyCount
            ? ` · ${readyCount} listo(s) para enviar gratis por WhatsApp (pulsa WhatsApp y se marca como enviado).`
            : " · Los avisos por WhatsApp se envían gratis con un clic en el botón WhatsApp.";
        info.textContent = `Cita: ${apptLabel} · Próximo corte: ${hairLabel} · Zona horaria ${tzLabel}. El Worker revisa D1 cada minuto.${readyNote}`;
      }
    }

    if (!state.backendAvailable) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>Sin conexión con Cloudflare D1</strong>
          <p>Los recordatorios se programan y envían desde el Worker. Conecta el backend para verlos aquí.</p>
        </div>
      </td></tr>`;
      return;
    }

    if (!state.remindersAvailable) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>No se pudieron cargar los recordatorios</strong>
          <p>Revisa que la tabla <code>reminders</code> exista en D1 (aplica la migración) y vuelve a intentar.</p>
        </div>
      </td></tr>`;
      return;
    }

    if (!state.allReminders.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>Sin recordatorios todavía</strong>
          <p>Al crear una cita se programan dos avisos: el de la cita a su hora y el del próximo corte calculado.</p>
        </div>
      </td></tr>`;
      return;
    }

    tbody.innerHTML = state.allReminders
      .map((r) => {
        const b = r.booking || {};
        const meta = REMINDER_STATUS[r.status] || { label: r.status, cls: "badge-ready" };
        const typeLabel = r.type === "appointment" ? "Cita" : "Próximo corte";
        const initials = String(b.clientName || "?")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w.charAt(0))
          .join("")
          .toUpperCase();
        const waUrl = AD.buildWALink(b.clientPhone, r.message || "");
        const isOpen = r.status === "pending" || r.status === "ready" || r.status === "failed";
        const canCancel = r.status === "pending" || r.status === "ready" || r.status === "failed";
        const isDone = r.status === "sent";
        const isCancelled = r.status === "cancelled";
        const actions = [];
        if (isOpen && state.reminderSettings && state.reminderSettings.wahaEnabled) {
          actions.push(`<button type="button" class="icon-btn wa" data-waha-send="${escapeHtml(r.id)}" title="Envía ahora por WAHA, igual que la agenda">Enviar WAHA</button>`);
        }
        if (isOpen) {
          actions.push(`<a href="${waUrl}" target="_blank" rel="noopener" class="icon-btn wa" data-wa-reminder="${escapeHtml(r.id)}" title="Abre WhatsApp con el mensaje listo y marca el recordatorio como enviado">WhatsApp</a>`);
        }
        if (isOpen) {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|sent">Marcar enviado</button>`);
        }
        if (r.status === "failed") {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|pending">Reintentar</button>`);
        }
        if (canCancel) {
          actions.push(`<button type="button" class="icon-btn danger" data-reminder-status="${escapeHtml(r.id)}|cancelled">Cancelar</button>`);
        }
        if (isCancelled) {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|pending">Reactivar</button>`);
        }
        if (isDone) {
          actions.push(`<button type="button" class="icon-btn" data-reminder-status="${escapeHtml(r.id)}|pending">Reabrir</button>`);
        }

        const detailMain = r.detail || (r.status === "pending" ? "Se enviará cuando llegue la hora programada." : "");
        return `
        <tr>
          <td>
            <span class="code-pill">${escapeHtml(typeLabel)}</span>
            <div class="cell-sub">${escapeHtml(formatReminderDate(r.dueAt))}</div>
            ${isDone && r.sentAt ? `<div class="cell-sub dim">Enviado: ${escapeHtml(formatReminderDate(r.sentAt))}</div>` : ""}
          </td>
          <td>
            <div class="client-cell">
              <span class="avatar" aria-hidden="true">${escapeHtml(initials)}</span>
              <div>
                <strong>${escapeHtml(b.clientName || "—")}</strong>
                <div class="cell-sub">+${escapeHtml(b.clientPhone || "")}</div>
                <div class="cell-sub dim">${escapeHtml(b.code || "")}${b.serviceName ? " · " + escapeHtml(b.serviceName) : ""}</div>
              </div>
            </div>
          </td>
          <td>
            <strong>${escapeHtml(typeLabel)}</strong>
            <div class="cell-sub">${r.type === "appointment" ? "Aviso de cita" : "Aviso de próximo corte"}</div>
          </td>
          <td><span class="mini-pill ${meta.cls}">${escapeHtml(meta.label)}</span></td>
          <td>
            <strong>${escapeHtml(r.subject || "")}</strong>
            <div class="cell-sub" title="${escapeHtml(r.message || "")}">${escapeHtml(truncateText(r.message || "", 110))}</div>
            ${detailMain ? `<div class="cell-sub dim">${escapeHtml(detailMain)}</div>` : ""}
          </td>
          <td>
            <div class="actions-cell">
              ${actions.length ? actions.join("") : `<span class="cell-sub dim">${isDone ? "Completado" : "Sin acciones"}</span>`}
            </div>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("[data-reminder-status]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const val = btn.dataset.reminderStatus || "";
        const idx = val.lastIndexOf("|");
        if (idx < 1) return;
        updateReminderStatus(val.slice(0, idx), val.slice(idx + 1));
      })
    );

    tbody.querySelectorAll("[data-waha-send]").forEach((btn) =>
      btn.addEventListener("click", () => sendReminderByWaha(btn.dataset.wahaSend))
    );

    tbody.querySelectorAll("[data-wa-reminder]").forEach((link) => {
      link.addEventListener("click", () => {
        const id = link.dataset.waReminder;
        if (id) updateReminderStatus(id, "sent", { fromWhatsApp: true });
      });
    });
  }

  async function updateReminderStatus(id, status, opts = {}) {
    if (!state.backendAvailable) return;
    try {
      const res = await fetch(apiUrl(`/api/reminders/${encodeURIComponent(id)}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
        body: JSON.stringify({ status })
      });
      if (res.status === 401) { logout(); return; }
      if (!res.ok) throw new Error("No se pudo actualizar el recordatorio.");
      showToast(
        opts.fromWhatsApp
          ? "WhatsApp abierto: recordatorio marcado como enviado."
          : status === "sent"
            ? "Recordatorio marcado como enviado."
            : status === "cancelled"
              ? "Recordatorio cancelado."
              : "Recordatorio reprogramado."
      );
      await loadReminders();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  async function sendReminderByWaha(id) {
    if (!state.backendAvailable || !id) return;
    try {
      const res = await fetch(apiUrl(`/api/reminders/${encodeURIComponent(id)}/send`), {
        method: "POST",
        headers: { "x-admin-pin": state.adminPin }
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { logout(); return; }
      if (!res.ok) throw new Error(data.error || "No se pudo enviar por WAHA");
      showToast("Recordatorio enviado por WAHA (WhatsApp automático).");
      await loadReminders();
    } catch (err) {
      showToast("Error WAHA: " + (err.message || err));
    }
  }

  async function runReminders() {
    if (!state.backendAvailable) {
      showToast("Conecta Cloudflare D1 para procesar recordatorios.");
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/reminders/run"), {
        method: "POST",
        headers: { "x-admin-pin": state.adminPin }
      });
      if (res.status === 401) { logout(); return; }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron procesar los recordatorios.");
      const s = data.summary || {};
      showToast(`Revisados ${s.checked || 0}: ${s.sent || 0} enviados, ${s.ready || 0} listos, ${s.failed || 0} fallidos, ${s.expired || 0} vencidos.`);
      await loadReminders();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }


  Object.assign(AD, {
    loadReminders, renderReminders, updateReminderStatus, sendReminderByWaha, runReminders
  });
})(window.BKAdmin);
