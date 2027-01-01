window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const {
    STORAGE_BOOKINGS, STORAGE_SETTINGS, ICON_EMPTY, state, $, $$,
    cleanDigits, escapeHtml, showToast, apiUrl, formatMoney, formatDateShort, formatTime12
  } = AD;

  const STORAGE_PAYROLL = "barberking_payroll_v1";
  const STORAGE_BARBERS = "barberking_barbers_v1";

  function localLoad(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch (_) { return fallback; }
  }
  function localSave(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }
  function clampPct(v, fallback = 50) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(100, Math.max(0, Math.round(n)));
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function isoDay(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase();
  }

  function periodBounds(period) {
    const now = new Date();
    if (period === "hoy") return [isoDay(now), isoDay(now)];
    if (period === "semana") {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      return [isoDay(start), isoDay(now)];
    }
    if (period === "mes") return [`${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`, isoDay(now)];
    if (period === "custom") return [$("#payFrom").value || "0000-01-01", $("#payTo").value || "9999-12-31"];
    return ["", ""];
  }

  function commissionFor(id) {
    const custom = state.barberCommissions[id];
    return custom === undefined ? state.commissionPct : clampPct(custom, state.commissionPct);
  }

  function computeSummary() {
    const [from, to] = periodBounds(state.payrollPeriod);
    const map = new Map();
    const activeBarbers = (state.barbers.length ? state.barbers : (state.CFG?.barbers || []))
      .filter((b) => b.id !== "cualquiera" && b.is_active !== 0 && b.is_active !== false);

    activeBarbers.forEach((b) => {
      map.set(b.name, {
        id: b.id, name: b.name, image: b.image || "",
        cuts: 0, completed: 0, gross: 0, bookings: []
      });
    });

    let unassigned = 0;
    state.allBookings.forEach((b) => {
      if (b.status === "cancelada") return;
      if (from && b.date < from) return;
      if (to && b.date > to) return;
      if (b.barberId === "cualquiera" || !b.barberName) { unassigned++; return; }
      const key = b.barberName;
      const row = map.get(key) || {
        id: b.barberId || "", name: key, image: "",
        cuts: 0, completed: 0, gross: 0, bookings: []
      };
      row.cuts++;
      if (b.status === "completada") row.completed++;
      row.gross += Number(b.price || 0);
      row.bookings.push(b);
      map.set(key, row);
    });

    return { from, to, unassigned, rows: Array.from(map.values()).sort((a, b) => b.gross - a.gross) };
  }

  function renderPayroll() {
    const tbody = $("#payrollTableBody");
    if (!tbody) return;
    const summary = computeSummary();
    const periodPayments = state.payments.filter((p) =>
      (!summary.from || p.period_to >= summary.from) && (!summary.to || p.period_from <= summary.to)
    );

    const totalCuts = summary.rows.reduce((a, r) => a + r.cuts, 0);
    const totalCompleted = summary.rows.reduce((a, r) => a + r.completed, 0);
    const totalGross = summary.rows.reduce((a, r) => a + r.gross, 0);
    const totalDue = summary.rows.reduce((a, r) => a + r.gross * commissionFor(r.id) / 100, 0);
    const totalPaid = periodPayments.reduce((a, p) => a + Number(p.amount_paid || 0), 0);

    $("#payKpiCuts").textContent = String(totalCuts);
    $("#payKpiCutsMeta").textContent = `${totalCompleted} completadas${summary.unassigned ? ` · ${summary.unassigned} sin barbero asignado` : ""}`;
    $("#payKpiGross").textContent = formatMoney(totalGross);
    $("#payKpiDue").textContent = formatMoney(totalDue);
    $("#payKpiPaid").textContent = formatMoney(totalPaid);
    $("#payKpiPaidMeta").textContent = `${periodPayments.length} pago(s) registrado(s)`;
    $("#payCommissionGlobal").value = state.commissionPct;

    if (!summary.rows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6"><div class="empty-state">
        <span class="empty-icon">${ICON_EMPTY}</span>
        <strong>Sin cortes en este período</strong>
        <p>Cambia el período o añade un barbero para empezar el control.</p>
      </div></td></tr>`;
    } else {
      tbody.innerHTML = summary.rows.map((r) => {
        const pct = commissionFor(r.id);
        const due = r.gross * pct / 100;
        const avatar = r.image
          ? `<img src="${escapeHtml(r.image)}" alt="" class="pay-avatar" />`
          : `<span class="avatar" aria-hidden="true">${escapeHtml(initials(r.name))}</span>`;
        return `<tr>
          <td><div class="client-cell">${avatar}<div><strong>${escapeHtml(r.name)}</strong>
            <div class="cell-sub dim">${escapeHtml(r.id || "")}</div></div></div></td>
          <td><strong>${r.cuts}</strong><div class="cell-sub">${r.completed} completadas</div></td>
          <td class="mono">${formatMoney(r.gross)}</td>
          <td><div class="pay-pct-wrap"><input type="number" class="pay-pct" min="0" max="100" step="1"
            value="${pct}" data-pay-pct="${escapeHtml(r.id)}" aria-label="Comisión de ${escapeHtml(r.name)}" /> <span>%</span></div></td>
          <td class="mono pay-due">${formatMoney(due)}</td>
          <td><div class="actions-cell">
            <button type="button" class="icon-btn" data-pay-detail="${escapeHtml(r.name)}">Detalle</button>
            <button type="button" class="icon-btn wa" data-pay-mark="${escapeHtml(r.id)}" data-pay-name="${escapeHtml(r.name)}"
              data-pay-cuts="${r.cuts}" data-pay-gross="${r.gross}" data-pay-pct="${pct}" data-pay-due="${due}">Marcar pagado</button>
          </div></td>
        </tr>`;
      }).join("");
      bindPayrollRowEvents(summary);
    }
    renderPayments();
    renderBarbers();
  }

  function bindPayrollRowEvents(summary) {
    $$("[data-pay-pct]").forEach((input) =>
      input.addEventListener("change", () => saveCommission(input.dataset.payPct, clampPct(input.value, state.commissionPct)))
    );
    $$("[data-pay-detail]").forEach((btn) =>
      btn.addEventListener("click", () => showDetail(summary.rows.find((r) => r.name === btn.dataset.payDetail)))
    );
    $$("[data-pay-mark]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const d = btn.dataset;
        if (!Number(d.payCuts)) { showToast("Este barbero no tiene cortes en el período."); return; }
        if (!confirm(`¿Registrar pago de ${formatMoney(d.payDue)} a ${d.payName} por ${d.payCuts} corte(s)?`)) return;
        recordPayment({
          barberId: d.payMark,
          barberName: d.payName,
          periodFrom: summary.from,
          periodTo: summary.to,
          haircuts: Number(d.payCuts),
          grossAmount: Number(d.payGross),
          commissionPct: Number(d.payPct),
          amountPaid: Number(d.payDue),
          note: `Pago de período (${summary.from || "inicio"} → ${summary.to || "hoy"})`
        });
      })
    );
  }

  function showDetail(row) {
    const box = $("#payrollDetail");
    if (!box || !row) return;
    const periodLabel = `${periodBounds(state.payrollPeriod)[0] || "inicio"} → ${periodBounds(state.payrollPeriod)[1] || "hoy"}`;
    const list = row.bookings.length
      ? row.bookings.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).map((b) => `
          <tr>
            <td><span class="code-pill">${escapeHtml(b.code)}</span><div class="cell-sub">${formatDateShort(b.date)} · ${formatTime12(b.time)}</div></td>
            <td>${escapeHtml(b.clientName)}</td>
            <td>${escapeHtml(b.serviceName)}</td>
            <td>${escapeHtml(b.status)}</td>
            <td class="mono">${formatMoney(b.price)}</td>
          </tr>`).join("")
      : `<tr class="empty-row"><td colspan="5">Sin cortes registrados en este período.</td></tr>`;
    box.hidden = false;
    box.innerHTML = `
      <div class="payroll-detail-head">
        <strong>Detalle de cortes · ${escapeHtml(row.name)}</strong>
        <span class="hint">${escapeHtml(periodLabel)} · ${row.cuts} corte(s) · ${formatMoney(row.gross)}</span>
        <button type="button" class="icon-btn" id="payDetailClose">Cerrar</button>
      </div>
      <div class="table-wrap"><table><thead><tr><th>Código / Fecha</th><th>Cliente</th><th>Servicio</th><th>Estado</th><th>Monto</th></tr></thead><tbody>${list}</tbody></table></div>`;
    $("#payDetailClose")?.addEventListener("click", () => { box.hidden = true; box.innerHTML = ""; });
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderPayments() {
    const tbody = $("#payrollPaymentsBody");
    if (!tbody) return;
    if (!state.payments.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="7"><div class="empty-state">
        <span class="empty-icon">${ICON_EMPTY}</span><strong>Sin pagos registrados</strong>
        <p>Al pagar a un barbero, pulsa «Marcar pagado» para guardar el registro aquí.</p>
      </div></td></tr>`;
      return;
    }
    tbody.innerHTML = state.payments.map((p) => `
      <tr>
        <td>${escapeHtml(String(p.paid_at || "").replace("T", " ").slice(0, 16))}</td>
        <td><strong>${escapeHtml(p.barber_name)}</strong></td>
        <td><span class="code-pill">${escapeHtml(p.period_from || "—")} → ${escapeHtml(p.period_to || "—")}</span>
          <div class="cell-sub">${Number(p.haircuts || 0)} cortes · ${Number(p.commission_pct || 0)}%</div></td>
        <td>${Number(p.haircuts || 0)}</td>
        <td class="mono pay-due">${formatMoney(p.amount_paid)}</td>
        <td class="cell-sub">${escapeHtml(p.note || "")}</td>
        <td><button type="button" class="icon-btn danger" data-pay-del="${escapeHtml(p.id)}">Anular</button></td>
      </tr>`).join("");
    tbody.querySelectorAll("[data-pay-del]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("¿Anular este registro de pago?")) return;
        await deletePayment(btn.dataset.payDel);
      })
    );
  }

  async function saveCommission(barberId, pct) {
    if (barberId) state.barberCommissions[barberId] = pct;
    else state.commissionPct = pct;
    if (state.backendAvailable) {
      const payload = barberId
        ? { [`commission_${barberId}`]: String(pct) }
        : { commission_pct: String(pct) };
      try {
        await fetch(apiUrl("/api/settings"), {
          method: "PUT",
          headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
          body: JSON.stringify(payload)
        });
      } catch (_) { showToast("No se pudo sincronizar la comisión con la base de datos."); }
    } else {
      localSave(STORAGE_PAYROLL, {
        commissionPct: state.commissionPct,
        barberCommissions: state.barberCommissions,
        payments: state.payments
      });
    }
    renderPayroll();
    showToast("Comisión actualizada.");
  }

  async function recordPayment(data) {
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/payroll"), {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
          body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error("Error al guardar el pago");
      } catch (err) { showToast(err.message || "No se pudo registrar el pago."); return; }
    } else {
      state.payments.unshift({ ...data, id: `local-${Date.now()}`, paid_at: new Date().toISOString() });
      localSave(STORAGE_PAYROLL, {
        commissionPct: state.commissionPct,
        barberCommissions: state.barberCommissions,
        payments: state.payments
      });
    }
    showToast("Pago registrado correctamente.");
    await loadPayroll();
  }

  async function deletePayment(id) {
    if (state.backendAvailable) {
      try {
        await fetch(apiUrl(`/api/payroll/${encodeURIComponent(id)}`), {
          method: "DELETE", headers: { "x-admin-pin": state.adminPin }
        });
      } catch (_) { showToast("No se pudo anular el pago."); return; }
    } else {
      state.payments = state.payments.filter((p) => p.id !== id);
      localSave(STORAGE_PAYROLL, {
        commissionPct: state.commissionPct,
        barberCommissions: state.barberCommissions,
        payments: state.payments
      });
    }
    showToast("Pago anulado.");
    await loadPayroll();
  }

  function exportCsv() {
    const summary = computeSummary();
    const rows = [["Barbero", "Cortes", "Completadas", "Monto cortes", "Comision %", "A pagar"]];
    summary.rows.forEach((r) => {
      const pct = commissionFor(r.id);
      rows.push([r.name, r.cuts, r.completed, r.gross.toFixed(2), pct, (r.gross * pct / 100).toFixed(2)]);
    });
    rows.push([]);
    rows.push(["TOTAL", summary.rows.reduce((a, r) => a + r.cuts, 0), "",
      summary.rows.reduce((a, r) => a + r.gross, 0).toFixed(2), "",
      summary.rows.reduce((a, r) => a + r.gross * commissionFor(r.id) / 100, 0).toFixed(2)]);
    const csv = "\uFEFF" + rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `barberking-pagos-${periodBounds(state.payrollPeriod)[0] || "todo"}-${periodBounds(state.payrollPeriod)[1] || "hoy"}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("CSV descargado.");
  }

  // ── Gestión del equipo (añadir, editar, borrar, subir foto) ─
  function renderBarbers() {
    const tbody = $("#barbersTableBody");
    if (!tbody) return;
    const barbers = state.barbers.filter((b) => b.id !== "cualquiera");
    if (!barbers.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">Sin barberos registrados.</td></tr>`;
      return;
    }
    tbody.innerHTML = barbers.map((b) => {
      const active = b.is_active !== 0 && b.is_active !== false;
      const photo = b.image
        ? `<img src="${escapeHtml(b.image)}" alt="" class="pay-avatar" />`
        : `<span class="avatar" aria-hidden="true">${escapeHtml(initials(b.name))}</span>`;
      const specs = Array.isArray(b.specialties) ? b.specialties.join(", ") : String(b.specialties || "");
      return `<tr class="${active ? "" : "row-inactive"}">
        <td><div class="client-cell">${photo}<div><strong>${escapeHtml(b.name)}</strong>
          <div class="cell-sub dim">${escapeHtml(b.id || "")}${active ? "" : " · Inactivo"}</div></div></div></td>
        <td><strong>${escapeHtml(b.role || "")}</strong><div class="cell-sub">${escapeHtml(specs)}</div></td>
        <td><span class="mini-pill badge-ready">★ ${escapeHtml(b.rating || "5.0")} · ${Number(b.reviews || 0)} reseñas</span></td>
        <td><label class="icon-btn wa pay-upload-btn">Subir foto
          <input type="file" accept="image/*" data-barber-photo="${escapeHtml(b.id)}" hidden />
        </label></td>
        <td><div class="actions-cell">
          <button type="button" class="icon-btn" data-barber-edit="${escapeHtml(b.id)}">Editar</button>
          ${active
            ? `<button type="button" class="icon-btn danger" data-barber-del="${escapeHtml(b.id)}" data-barber-name="${escapeHtml(b.name)}">Eliminar</button>`
            : `<button type="button" class="icon-btn" data-barber-activate="${escapeHtml(b.id)}">Reactivar</button>`}
        </div></td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-barber-photo]").forEach((input) =>
      input.addEventListener("change", async () => {
        const file = input.files?.[0];
        if (!file) return;
        const dataUrl = await compressImage(file);
        if (!dataUrl) { showToast("No se pudo procesar la imagen."); return; }
        await saveBarber({ id: input.dataset.barberPhoto, imageData: dataUrl }, "Foto actualizada.");
        input.value = "";
      })
    );
    tbody.querySelectorAll("[data-barber-edit]").forEach((btn) =>
      btn.addEventListener("click", () => openBarberForm(state.barbers.find((b) => b.id === btn.dataset.barberEdit)))
    );
    tbody.querySelectorAll("[data-barber-del]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (!confirm(`¿Eliminar a ${btn.dataset.barberName} del equipo? Sus citas anteriores se conservarán.`)) return;
        deleteBarber(btn.dataset.barberDel);
      })
    );
    tbody.querySelectorAll("[data-barber-activate]").forEach((btn) =>
      btn.addEventListener("click", () => saveBarber({ id: btn.dataset.barberActivate, isActive: true }, "Barbero reactivado."))
    );
  }

  function openBarberForm(barber) {
    const form = $("#barberForm");
    if (!form) return;
    form.hidden = false;
    $("#barberId").value = barber?.id || "";
    $("#barberName").value = barber?.name || "";
    $("#barberRole").value = barber?.role || "";
    $("#barberExperience").value = barber?.experience || "";
    $("#barberRating").value = barber?.rating || "5.0";
    $("#barberReviews").value = barber?.reviews ?? "";
    $("#barberSpecs").value = Array.isArray(barber?.specialties) ? barber.specialties.join(", ") : "";
    $("#barberImageUrl").value = "";
    $("#barberImageFile").value = "";
    $("#barberName").focus();
  }

  async function compressImage(file) {
    try {
      const bitmap = await createImageBitmap(file);
      const maxW = 400, maxH = 500;
      const scale = Math.min(maxW / bitmap.width, maxH / bitmap.height, 1);
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      // Recorte tipo cover para evitar estirar la imagen
      const targetRatio = maxW / maxH;
      const srcRatio = bitmap.width / bitmap.height;
      let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;
      if (srcRatio > targetRatio) { sw = Math.round(bitmap.height * targetRatio); sx = Math.round((bitmap.width - sw) / 2); }
      else { sh = Math.round(bitmap.width / targetRatio); sy = Math.round((bitmap.height - sh) / 2); }
      ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h);
      bitmap.close?.();
      const url = canvas.toDataURL("image/webp", 0.74);
      return url.startsWith("data:image/webp") ? url : canvas.toDataURL("image/jpeg", 0.74);
    } catch (_) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => resolve("");
        reader.readAsDataURL(file);
      });
    }
  }

  async function saveBarber(payload, successMsg = "Barbero guardado.") {
    if (state.backendAvailable) {
      const url = payload.id
        ? apiUrl(`/api/barbers/${encodeURIComponent(payload.id)}`)
        : apiUrl("/api/barbers");
      try {
        const res = await fetch(url, {
          method: payload.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo guardar el barbero");
      } catch (err) { showToast(err.message || "Error al guardar."); return false; }
    } else {
      if (payload.id) {
        state.barbers = state.barbers.map((b) => b.id === payload.id ? { ...b, ...payload } : b);
      } else {
        const id = String(payload.name || "barbero").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36);
        state.barbers.push({ id, is_active: 1, ...payload });
      }
      localSave(STORAGE_BARBERS, state.barbers);
      state.CFG = AD.loadEffectiveConfig ? AD.loadEffectiveConfig() : state.CFG;
    }
    showToast(successMsg);
    await loadPayroll();
    return true;
  }

  async function deleteBarber(id) {
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl(`/api/barbers/${encodeURIComponent(id)}`), {
          method: "DELETE", headers: { "x-admin-pin": state.adminPin }
        });
        if (!res.ok) throw new Error("No se pudo eliminar");
      } catch (_) { showToast("No se pudo eliminar el barbero."); return; }
    } else {
      state.barbers = state.barbers.filter((b) => b.id !== id);
      localSave(STORAGE_BARBERS, state.barbers);
    }
    showToast("Barbero eliminado del equipo.");
    await loadPayroll();
  }

  async function loadPayroll() {
    if (state.backendAvailable) {
      try {
        const headers = { "x-admin-pin": state.adminPin };
        const [setRes, payRes, barRes] = await Promise.all([
          fetch(apiUrl("/api/settings"), { headers }),
          fetch(apiUrl("/api/payroll"), { headers }),
          fetch(apiUrl("/api/barbers"), { headers })
        ]);
        if (setRes.ok) {
          const s = (await setRes.json()).settings || {};
          state.commissionPct = clampPct(s.commission_pct, 50);
          state.barberCommissions = {};
          Object.entries(s).forEach(([k, v]) => {
            if (k.startsWith("commission_")) state.barberCommissions[k.slice("commission_".length)] = clampPct(v, state.commissionPct);
          });
        }
        if (payRes.ok) { state.payments = (await payRes.json()).payments || []; state.paymentsAvailable = true; }
        else state.paymentsAvailable = false;
        if (barRes.ok) state.barbers = (await barRes.json()).barbers || [];
      } catch (_) { state.paymentsAvailable = false; }
    } else {
      const saved = localLoad(STORAGE_PAYROLL, {});
      state.commissionPct = clampPct(saved.commissionPct, 50);
      state.barberCommissions = saved.barberCommissions || {};
      state.payments = saved.payments || [];
      state.paymentsAvailable = true;
      state.barbers = localLoad(STORAGE_BARBERS, state.CFG?.barbers || []);
    }
    renderPayroll();
  }

  function bindPayrollEvents() {
    $$("[data-pay-period]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.payrollPeriod = btn.dataset.payPeriod;
        $$("[data-pay-period]").forEach((b) => b.classList.toggle("active", b === btn));
        const custom = $("#payrollCustom");
        if (custom) custom.hidden = state.payrollPeriod !== "custom";
        $("#payrollDetail").hidden = true;
        renderPayroll();
      })
    );
    $("#payFrom")?.addEventListener("change", renderPayroll);
    $("#payTo")?.addEventListener("change", renderPayroll);
    $("#paySaveCommission")?.addEventListener("click", () =>
      saveCommission("", clampPct($("#payCommissionGlobal").value, 50))
    );
    $("#payExportCsv")?.addEventListener("click", exportCsv);
    $("#barberAddBtn")?.addEventListener("click", () => openBarberForm(null));
    $("#barberCancelBtn")?.addEventListener("click", () => { $("#barberForm").hidden = true; });

    $("#barberForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("#barberId").value.trim();
      const file = $("#barberImageFile").files?.[0];
      const imageData = file ? await compressImage(file) : undefined;
      const payload = {
        ...(id ? { id } : {}),
        name: $("#barberName").value.trim(),
        role: $("#barberRole").value.trim(),
        experience: $("#barberExperience").value.trim(),
        rating: $("#barberRating").value.trim() || "5.0",
        reviews: Number($("#barberReviews").value || 0),
        specialties: $("#barberSpecs").value,
        image: $("#barberImageUrl").value.trim(),
        ...(imageData ? { imageData } : {})
      };
      if (!payload.name) { showToast("Escribe el nombre del barbero."); return; }
      const ok = await saveBarber(payload, id ? "Barbero actualizado." : "Barbero añadido al equipo.");
      if (ok) $("#barberForm").hidden = true;
    });
  }

  Object.assign(AD, {
    loadPayroll, renderPayroll, recordPayment, deletePayment,
    saveCommission, exportCsv, bindPayrollEvents
  });
})(window.BKAdmin);
