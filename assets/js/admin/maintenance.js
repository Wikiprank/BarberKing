window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const {
    STORAGE_BOOKINGS, state, $, escapeHtml, showToast, apiUrl
  } = AD;

  function pill(ok, label) {
    return `<span class="mini-pill ${ok ? "badge-sent" : "badge-err"}">${escapeHtml(label)}</span>`;
  }

  async function checkConnection(notify = false) {
    const box = $("#connStatus");
    if (!box) return;
    if (!state.backendAvailable) {
      box.innerHTML = `${pill(false, "Sin backend")} Modo navegador: los datos solo se guardan en este dispositivo.`;
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/connection-status"), { headers: { "x-admin-pin": state.adminPin } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo verificar");
      const wa = data.whatsapp || { state: "unknown", detail: "Sin información" };
      const waOk = wa.state === "working";
      box.innerHTML = `
        <div class="conn-row">${pill(data.d1 === "ok", "Cloudflare D1")} <span>${data.d1 === "ok" ? "Base de datos conectada" : escapeHtml(data.d1)}</span></div>
        <div class="conn-row">${pill(waOk, "WhatsApp WAHA")} <span>${escapeHtml(wa.detail || wa.state)}</span></div>`;
      renderBackupInfo(data.backup || {});
      if (notify) showToast(waOk ? "D1 y WhatsApp (WAHA) conectados correctamente." : "Revisa el estado de WAHA en el detalle.");
    } catch (err) {
      box.innerHTML = `${pill(false, "Error")} ${escapeHtml(err.message || "No se pudo verificar la conexión")}`;
    }
  }

  async function resetData() {
    const answer = prompt("Escribe LIMPIAR para borrar TODAS las citas, recordatorios, pagos e historial.\nLos maestros, servicios y ajustes se conservarán:");
    if (answer !== "LIMPIAR") return;
    if (!state.backendAvailable) {
      try {
        localStorage.removeItem(STORAGE_BOOKINGS);
        localStorage.removeItem("barberking_custom_reminders_v1");
        const payroll = JSON.parse(localStorage.getItem("barberking_payroll_v1") || "{}");
        payroll.payments = [];
        localStorage.setItem("barberking_payroll_v1", JSON.stringify(payroll));
      } catch (_) {}
      showToast("Datos operativos borrados en este dispositivo (maestros conservados).");
      await AD.refreshAll(true);
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/reset-data"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
        body: JSON.stringify({ confirm: "LIMPIAR" })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo limpiar la base de datos");
      const d = data.deleted || {};
      const total = Object.values(d).reduce((a, n) => a + Number(n || 0), 0);
      showToast(`Base de datos limpia: ${total} registro(s) eliminados. Maestros, servicios y ajustes conservados.`);
      await AD.refreshAll(true);
      await checkConnection();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  function formatStamp(value) {
    if (!value) return "Aún no se ha creado";
    const s = String(value).endsWith("Z") ? String(value) : `${String(value).replace(" ", "T")}Z`;
    const dt = new Date(s);
    if (Number.isNaN(dt.getTime())) return String(value);
    return dt.toLocaleString("es-ES", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function renderBackupInfo(backup) {
    const box = $("#backupInfo");
    if (!box) return;
    box.textContent = `Último respaldo: ${formatStamp(backup.lastBackupAt)} · Respaldo automático: ${backup.lastAutoBackup ? formatStamp(backup.lastAutoBackup) : "pendiente"}`;
  }

  function filenameFromDisposition(header, fallback) {
    const m = /filename="?([^";]+)"?/i.exec(header || "");
    return m ? m[1] : fallback;
  }

  async function downloadAuthorized(path, fallbackName) {
    if (!state.backendAvailable) {
      showToast("Conecta Cloudflare D1 para descargar el respaldo.");
      return;
    }
    try {
      const res = await fetch(apiUrl(path), { headers: { "x-admin-pin": state.adminPin } });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo generar la descarga");
      }
      const blob = await res.blob();
      const name = filenameFromDisposition(res.headers.get("content-disposition"), fallbackName);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast("Descarga iniciada.");
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  async function createBackupNow() {
    if (!state.backendAvailable) {
      showToast("Conecta Cloudflare D1 para crear una copia.");
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/backup/snapshot"), {
        method: "POST",
        headers: { "x-admin-pin": state.adminPin }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo crear la copia");
      showToast(`Copia guardada en D1 (${Math.round(Number(data.sizeBytes || 0) / 1024)} KB).`);
      await checkConnection();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  async function runMaintenanceNow() {
    if (!state.backendAvailable) {
      showToast("Conecta Cloudflare D1 para ejecutar la limpieza.");
      return;
    }
    try {
      const res = await fetch(apiUrl("/api/maintenance/run"), {
        method: "POST",
        headers: { "x-admin-pin": state.adminPin }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo ejecutar la limpieza");
      showToast(data.summary?.ran ? "Limpieza diaria ejecutada." : "La limpieza diaria ya se ejecutó hoy.");
      await checkConnection();
    } catch (err) {
      showToast("Error: " + (err.message || err));
    }
  }

  function bindMaintenanceEvents() {
    $("#checkConnBtn")?.addEventListener("click", () => checkConnection(true));
    $("#resetDataBtn")?.addEventListener("click", resetData);
    $("#backupDownloadBtn")?.addEventListener("click", () => downloadAuthorized("/api/backup", "barberking-respaldo.json"));
    $("#backupCsvBtn")?.addEventListener("click", () => downloadAuthorized("/api/backup/csv", "barberking-citas.csv"));
    $("#backupSnapshotBtn")?.addEventListener("click", createBackupNow);
    $("#maintenanceRunBtn")?.addEventListener("click", runMaintenanceNow);
  }

  Object.assign(AD, {
    checkConnection, resetData, bindMaintenanceEvents,
    renderBackupInfo, createBackupNow, runMaintenanceNow
  });
})(window.BKAdmin);
