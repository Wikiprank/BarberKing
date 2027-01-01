window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const {
    ICON_EMPTY, state, $, escapeHtml, showToast, apiUrl, formatMoney
  } = AD;

  let clients = [];
  let clientsTotal = 0;
  let clientsError = "";
  let searchTimer = null;
  let initialized = false;

  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase() || "?";
  }

  function formatDate(value) {
    if (!value) return "—";
    const s = String(value).slice(0, 10);
    const [y, m, d] = s.split("-").map(Number);
    if (!y || !m || !d) return escapeHtml(value);
    return new Date(y, m - 1, d).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
  }

  async function loadClients() {
    const tbody = $("#clientsTableBody");
    if (!tbody) return;
    if (!state.backendAvailable) {
      clientsError = "Conecta Cloudflare D1 para ver y gestionar tus clientes.";
      clients = [];
      renderClients();
      return;
    }
    const search = ($("#clientSearchInput")?.value || "").trim();
    try {
      const res = await fetch(apiUrl(`/api/clients?limit=300&search=${encodeURIComponent(search)}`), {
        headers: { "x-admin-pin": state.adminPin }
      });
      if (res.status === 401) { AD.logout?.(); throw new Error("PIN incorrecto."); }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudieron cargar los clientes (aplica la migración 0011)");
      clients = data.clients || [];
      clientsTotal = Number(data.total ?? clients.length);
      clientsError = "";
    } catch (err) {
      clientsError = err.message || "No se pudieron cargar los clientes.";
      clients = [];
    }
    const tabCount = $("#tabClientsCount");
    if (tabCount) tabCount.textContent = String(clientsTotal);
    renderClients();
  }

  function renderClients() {
    const tbody = $("#clientsTableBody");
    if (!tbody) return;
    if (clientsError) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6"><div class="empty-state"><span class="empty-icon">${ICON_EMPTY}</span>
        <strong>Clientes no disponibles</strong><p>${escapeHtml(clientsError)}</p></div></td></tr>`;
      return;
    }
    if (!clients.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6"><div class="empty-state"><span class="empty-icon">${ICON_EMPTY}</span>
        <strong>Sin clientes ${$("#clientSearchInput")?.value ? "con esa búsqueda" : "todavía"}</strong>
        <p>Los clientes se crean automáticamente cuando alguien reserva una cita.</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = clients.map((c) => {
      const waUrl = AD.buildWALink(c.phone, `Hola ${c.name || ""}, te saludamos de ${state.CFG.brandName}.`);
      const notes = c.notes ? (c.notes.length > 90 ? c.notes.slice(0, 89) + "…" : c.notes) : "";
      return `<tr>
        <td>
          <div class="client-cell">
            <span class="avatar" aria-hidden="true">${escapeHtml(initials(c.name))}</span>
            <div>
              <strong>${escapeHtml(c.name || "Cliente")}</strong>
              <div class="cell-sub">+${escapeHtml(c.phone)}</div>
              <div class="cell-sub dim">${escapeHtml(c.email || "")}</div>
            </div>
          </div>
        </td>
        <td>
          <strong>${Number(c.totalBookings || 0)}</strong>
          <div class="cell-sub">${Number(c.completedBookings || 0)} completadas${Number(c.cancelledBookings || 0) ? ` · ${Number(c.cancelledBookings)} canceladas` : ""}</div>
        </td>
        <td class="mono">${formatMoney(c.totalSpent)}</td>
        <td>${formatDate(c.lastVisit || c.lastBookingDate)}</td>
        <td class="cell-sub">${escapeHtml(notes || "—")}${c.birthday ? `<div class="cell-sub dim">🎂 ${escapeHtml(c.birthday)}</div>` : ""}</td>
        <td>
          <div class="actions-cell">
            <button type="button" class="icon-btn" data-client-history="${escapeHtml(c.id)}">Historial</button>
            <button type="button" class="icon-btn" data-client-edit="${escapeHtml(c.id)}">Editar</button>
            <a href="${waUrl}" target="_blank" rel="noopener" class="icon-btn wa">WhatsApp</a>
          </div>
        </td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-client-edit]").forEach((btn) =>
      btn.addEventListener("click", () => openClientForm(clients.find((c) => c.id === btn.dataset.clientEdit)))
    );
    tbody.querySelectorAll("[data-client-history]").forEach((btn) =>
      btn.addEventListener("click", () => showClientHistory(clients.find((c) => c.id === btn.dataset.clientHistory)))
    );
  }

  function openClientForm(client) {
    const form = $("#clientForm");
    if (!form || !client) return;
    $("#clientId").value = client.id;
    $("#clientName").value = client.name || "";
    $("#clientEmail").value = client.email || "";
    $("#clientBirthday").value = client.birthday || "";
    $("#clientNotes").value = client.notes || "";
    form.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function saveClient(e) {
    e.preventDefault();
    const id = $("#clientId")?.value;
    if (!id) return;
    const payload = {
      name: $("#clientName").value.trim(),
      email: $("#clientEmail").value.trim(),
      birthday: $("#clientBirthday").value.trim(),
      notes: $("#clientNotes").value.trim()
    };
    try {
      const res = await fetch(apiUrl(`/api/clients/${encodeURIComponent(id)}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar el cliente");
      showToast("Cliente actualizado.");
      $("#clientForm").hidden = true;
      await loadClients();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  async function showClientHistory(client) {
    const box = $("#clientDetail");
    if (!box || !client) return;
    box.hidden = false;
    box.innerHTML = `<div class="payroll-detail-head"><strong>Historial de ${escapeHtml(client.name || "cliente")}</strong>
      <span class="hint">+${escapeHtml(client.phone)}</span>
      <button type="button" class="icon-btn" id="clientDetailClose">Cerrar</button></div>
      <p class="hint" style="padding:0.6rem 0;">Cargando historial…</p>`;
    $("#clientDetailClose")?.addEventListener("click", () => { box.hidden = true; box.innerHTML = ""; });
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    try {
      const res = await fetch(apiUrl(`/api/clients/${encodeURIComponent(client.id)}/bookings`), {
        headers: { "x-admin-pin": state.adminPin }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo cargar el historial");
      const list = data.bookings || [];
      const rows = list.length
        ? list.map((b) => `<tr>
            <td><span class="code-pill">${escapeHtml(b.code)}</span><div class="cell-sub">${escapeHtml(b.date)} · ${escapeHtml(b.time)}</div></td>
            <td>${escapeHtml(b.serviceName)}</td>
            <td>${escapeHtml(b.barberName)}</td>
            <td><span class="badge-status ${b.status === "completada" ? "badge-sent" : b.status === "cancelada" ? "badge-err" : "badge-ready"}">${escapeHtml(b.status)}</span></td>
            <td class="mono">${formatMoney(b.price)}</td>
          </tr>`).join("")
        : `<tr class="empty-row"><td colspan="5">Sin citas registradas para este cliente.</td></tr>`;
      box.innerHTML = `<div class="payroll-detail-head"><strong>Historial de ${escapeHtml(client.name || "cliente")}</strong>
        <span class="hint">+${escapeHtml(client.phone)} · ${list.length} cita(s)</span>
        <button type="button" class="icon-btn" id="clientDetailClose">Cerrar</button></div>
        <div class="table-wrap"><table><thead><tr><th>Código / Fecha</th><th>Servicio</th><th>Barbero</th><th>Estado</th><th>Monto</th></tr></thead><tbody>${rows}</tbody></table></div>`;
      $("#clientDetailClose")?.addEventListener("click", () => { box.hidden = true; box.innerHTML = ""; });
    } catch (err) {
      box.innerHTML = `<div class="payroll-detail-head"><strong>Historial</strong><button type="button" class="icon-btn" id="clientDetailClose">Cerrar</button></div>
        <p class="hint" style="padding:0.6rem 0;">${escapeHtml(err.message || "Error al cargar el historial")}</p>`;
      $("#clientDetailClose")?.addEventListener("click", () => { box.hidden = true; box.innerHTML = ""; });
    }
  }

  function bindClientEvents() {
    if (initialized) return;
    initialized = true;
    $("#clientSearchInput")?.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadClients, 280);
    });
    $("#clientsReloadBtn")?.addEventListener("click", loadClients);
    $("#clientForm")?.addEventListener("submit", saveClient);
    $("#clientCancelBtn")?.addEventListener("click", () => { $("#clientForm").hidden = true; });
  }

  Object.assign(AD, { loadClients, renderClients, bindClientEvents });
})(window.BKAdmin);
