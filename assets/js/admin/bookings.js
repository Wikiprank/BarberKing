window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const {
    STORAGE_BOOKINGS, ICON_EMPTY, state, $, $$,
    cleanDigits, escapeHtml, showToast, apiUrl,
    formatMoney, formatTime12, formatDateShort
  } = AD;

  function renderKPIs() {
    const s = state.bookingStats;
    if (s) {
      $("#kpiTotal").textContent = s.total;
      $("#kpiConfirmed").textContent = s.confirmed;
      $("#kpiCompleted").textContent = s.completed;
      $("#kpiRevenue").textContent = formatMoney(s.revenue);
      return;
    }
    $("#kpiTotal").textContent = state.allBookings.length;
    $("#kpiConfirmed").textContent = state.allBookings.filter((b) => b.status === "confirmada").length;
    $("#kpiCompleted").textContent = state.allBookings.filter((b) => b.status === "completada").length;
    $("#kpiRevenue").textContent = formatMoney(
      state.allBookings.filter((b) => b.status !== "cancelada").reduce((a, b) => a + Number(b.price || 0), 0)
    );
  }


  function buildWALink(phone, text) {
    return `https://wa.me/${cleanDigits(phone)}?text=${encodeURIComponent(text)}`;
  }

  function notifPill(label, obj) {
    const st = obj?.status || "ready";
    const cls = st === "sent" ? "badge-sent" : st === "error" ? "badge-err" : st === "simulated" ? "badge-sim" : "badge-ready";
    return `<span class="mini-pill ${cls}" title="${escapeHtml(obj?.detail || "")}">${label}</span>`;
  }

  function renderTable() {
    const body = $("#bookingsTableBody");
    const q = ($("#searchInput").value || "").trim().toLowerCase();
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const filtered = state.allBookings.filter((b) => {
      if (state.currentFilter === "hoy") {
        if (b.date !== todayIso || b.status === "cancelada") return false;
      } else if (state.currentFilter !== "todas" && b.status !== state.currentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (b.clientName || "").toLowerCase().includes(q) ||
        (b.code || "").toLowerCase().includes(q) ||
        (b.clientPhone || "").includes(q) ||
        (b.clientEmail || "").toLowerCase().includes(q)
      );
    });

    if (!filtered.length) {
      body.innerHTML = `<tr class="empty-row"><td colspan="6">
        <div class="empty-state">
          <span class="empty-icon">${ICON_EMPTY}</span>
          <strong>Sin reservas por aquí</strong>
          <p>${state.allBookings.length ? "No hay citas que coincidan con este filtro o búsqueda." : "Aún no hay citas registradas. Las reservas de BarberKing aparecerán aquí al instante."}</p>
        </div>
      </td></tr>`;
      return;
    }

    body.innerHTML = filtered
      .map((b) => {
        const statusCls = b.status === "completada" ? "badge-sent" : b.status === "cancelada" ? "badge-err" : "badge-ready";
        const n = b.notifications || {};
        const initials = String(b.clientName || "?")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w.charAt(0))
          .join("")
          .toUpperCase();
        const waClientUrl = buildWALink(
          b.clientPhone,
          `Hola ${b.clientName}, te recordamos tu cita ${b.code} en ${state.CFG.brandName}: ${b.serviceName} con ${b.barberName} el ${formatDateShort(b.date)} a las ${formatTime12(b.time)}.`
        );
        return `
        <tr>
          <td>
            <span class="code-pill">${escapeHtml(b.code)}</span>
            <div class="cell-sub">${formatDateShort(b.date)} · ${formatTime12(b.time)}</div>
          </td>
          <td>
            <div class="client-cell">
              <span class="avatar" aria-hidden="true">${escapeHtml(initials)}</span>
              <div>
                <strong>${escapeHtml(b.clientName)}</strong>
                <div class="cell-sub">+${escapeHtml(b.clientPhone)}</div>
                <div class="cell-sub dim">${escapeHtml(b.clientEmail)}</div>
              </div>
            </div>
          </td>
          <td>
            <strong>${escapeHtml(b.serviceName)}</strong>
            <div class="cell-sub">${escapeHtml(b.barberName)} · ${formatMoney(b.price)}</div>
          </td>
          <td><span class="badge-status ${statusCls}">${escapeHtml(b.status)}</span></td>
          <td>
            <div class="mini-pills">
              ${notifPill("WA Dueño", n.whatsappOwner)}
              ${notifPill("WA Cli", n.whatsappClient)}
              ${notifPill("Mail Dueño", n.emailOwner)}
              ${notifPill("Mail Cli", n.emailClient)}
            </div>
          </td>
          <td>
            <div class="actions-cell">
              <a href="${waClientUrl}" target="_blank" rel="noopener" class="icon-btn wa">WhatsApp</a>
              ${b.status !== "completada" ? `<button type="button" class="icon-btn" data-status="${escapeHtml(b.id)}|completada">Lista</button>` : ""}
              ${b.status !== "cancelada" ? `<button type="button" class="icon-btn danger" data-status="${escapeHtml(b.id)}|cancelada">Cancelar</button>` : `<button type="button" class="icon-btn" data-status="${escapeHtml(b.id)}|confirmada">Reactivar</button>`}
              <button type="button" class="icon-btn danger" data-delete="${escapeHtml(b.id)}">Eliminar</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    body.querySelectorAll("[data-status]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const [id, st] = btn.dataset.status.split("|");
        updateBookingStatus(id, st);
      })
    );
    body.querySelectorAll("[data-delete]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (confirm("¿Eliminar definitivamente esta cita?")) deleteBooking(btn.dataset.delete);
      })
    );
  }

  async function updateBookingStatus(id, status) {
    if (state.backendAvailable) {
      await fetch(apiUrl(`/api/bookings/${encodeURIComponent(id)}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
        body: JSON.stringify({ status })
      });
    } else {
      state.allBookings = state.allBookings.map((b) => (b.id === id ? { ...b, status } : b));
      localStorage.setItem(STORAGE_BOOKINGS, JSON.stringify(state.allBookings));
    }
    showToast(`Estado actualizado a "${status}".`);
    await AD.loadBookings();
    await AD.loadReminders();
    await AD.loadPayroll();
  }

  async function deleteBooking(id) {
    if (state.backendAvailable) {
      await fetch(apiUrl(`/api/bookings/${encodeURIComponent(id)}`), {
        method: "DELETE",
        headers: { "x-admin-pin": state.adminPin }
      });
    } else {
      state.allBookings = state.allBookings.filter((b) => b.id !== id);
      localStorage.setItem(STORAGE_BOOKINGS, JSON.stringify(state.allBookings));
    }
    showToast("Cita eliminada.");
    await AD.loadBookings();
    await AD.loadReminders();
    await AD.loadPayroll();
  }


  Object.assign(AD, {
    renderKPIs, buildWALink, notifPill, renderTable,
    updateBookingStatus, deleteBooking
  });
})(window.BKAdmin);
