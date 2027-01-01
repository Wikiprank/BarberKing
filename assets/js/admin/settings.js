window.BKAdmin = window.BKAdmin || {};
(function (AD) {
  const {
    STORAGE_SETTINGS, DEFAULT_REMINDERS, state, $,
    cleanDigits, showToast, apiUrl, loadEffectiveConfig
  } = AD;

  function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function getReminderCfg() {
    return { ...DEFAULT_REMINDERS, ...(state.CFG.reminders || {}) };
  }

  function hydrateSettingsForm() {
    $("#setBrandName").value = state.CFG.brandName || "";
    $("#setAddress").value = state.CFG.address || "";
    if ($("#setCity")) $("#setCity").value = state.CFG.city || "";
    if ($("#setMapLat")) $("#setMapLat").value = state.CFG.location?.lat ?? "";
    if ($("#setMapLng")) $("#setMapLng").value = state.CFG.location?.lng ?? "";
    $("#setOwnerName").value = state.CFG.owner?.name || "";
    $("#setOwnerWA").value = state.CFG.owner?.whatsapp || "";
    $("#setOwnerEmail").value = state.CFG.owner?.email || "";
    $("#setEjEnabled").checked = Boolean(state.CFG.emailjs?.enabled);
    $("#setEjPublic").value = state.CFG.emailjs?.publicKey || "";
    $("#setEjService").value = state.CFG.emailjs?.serviceId || "";
    $("#setEjClientTpl").value = state.CFG.emailjs?.clientTemplateId || "";
    $("#setEjOwnerTpl").value = state.CFG.emailjs?.ownerTemplateId || "";
    $("#setWaHookEnabled").checked = Boolean(state.CFG.whatsappWebhook?.enabled);
    $("#setWaHookUrl").value = state.CFG.whatsappWebhook?.url || "";
    if ($("#setBackendUrl")) $("#setBackendUrl").value = state.CFG.backendUrl || "";
    if ($("#setSlotInterval")) {
      $("#setSlotInterval").value = clampInt(state.CFG.schedule?.slotIntervalMinutes ?? 45, 15, 240, 45);
    }
    const rem = getReminderCfg();
    $("#setRemApptEnabled").checked = Boolean(rem.appointmentEnabled);
    $("#setRemLeadMin").value = clampInt(rem.leadMinutes, 0, 1440, 0);
    $("#setRemHairEnabled").checked = Boolean(rem.haircutEnabled);
    $("#setRemHairDays").value = clampInt(rem.haircutDays, 1, 365, 21);
    $("#setRemHairHour").value = clampInt(rem.haircutHour, 0, 23, 10);
    $("#setRemTzHours").value = Math.round(clampInt(rem.timezoneOffsetMinutes, -720, 840, -240) / 60);
  }

  function readSettingsForm() {
    const wa = cleanDigits($("#setOwnerWA").value) || window.BARBER_CONFIG.owner.whatsapp;
    const tzRaw = $("#setRemTzHours").value.trim();
    const tzMinutes = tzRaw === "" ? -240 : clampInt(Number(tzRaw) * 60, -720, 840, -240);
    const latRaw = $("#setMapLat")?.value.trim() ?? "";
    const lngRaw = $("#setMapLng")?.value.trim() ?? "";
    const latNum = latRaw === "" ? NaN : Number(latRaw);
    const lngNum = lngRaw === "" ? NaN : Number(lngRaw);
    const fallbackLoc = window.BARBER_CONFIG.location || { lat: 10.033776, lng: -69.360216 };
    return {
      brandName: $("#setBrandName").value.trim() || window.BARBER_CONFIG.brandName,
      address: $("#setAddress").value.trim() || window.BARBER_CONFIG.address,
      city: $("#setCity")?.value.trim() || window.BARBER_CONFIG.city,
      location: {
        lat: Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : fallbackLoc.lat,
        lng: Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : fallbackLoc.lng
      },
      owner: {
        name: $("#setOwnerName").value.trim() || window.BARBER_CONFIG.owner.name,
        whatsapp: wa,
        email: $("#setOwnerEmail").value.trim() || window.BARBER_CONFIG.owner.email,
        displayPhone: `+${wa}`
      },
      emailjs: {
        enabled: $("#setEjEnabled").checked,
        publicKey: $("#setEjPublic").value.trim(),
        serviceId: $("#setEjService").value.trim(),
        clientTemplateId: $("#setEjClientTpl").value.trim(),
        ownerTemplateId: $("#setEjOwnerTpl").value.trim()
      },
      whatsappWebhook: {
        enabled: $("#setWaHookEnabled").checked,
        url: $("#setWaHookUrl").value.trim()
      },
      schedule: {
        slotIntervalMinutes: clampInt($("#setSlotInterval")?.value, 15, 240, 45)
      },
      reminders: {
        appointmentEnabled: $("#setRemApptEnabled").checked,
        leadMinutes: clampInt($("#setRemLeadMin").value, 0, 1440, 0),
        haircutEnabled: $("#setRemHairEnabled").checked,
        haircutDays: clampInt($("#setRemHairDays").value, 1, 365, 21),
        haircutHour: clampInt($("#setRemHairHour").value, 0, 23, 10),
        timezoneOffsetMinutes: tzMinutes
      },
      backendUrl: ($("#setBackendUrl")?.value || "").trim() || state.CFG.backendUrl || ""
    };
  }

  function toRemoteSettings(s) {
    return {
      brand_name: s.brandName,
      address: s.address,
      city: s.city,
      map_lat: s.location?.lat != null ? String(s.location.lat) : "",
      map_lng: s.location?.lng != null ? String(s.location.lng) : "",
      owner_name: s.owner.name,
      owner_whatsapp: s.owner.whatsapp,
      owner_email: s.owner.email,
      emailjs_enabled: s.emailjs.enabled ? "1" : "0",
      emailjs_public_key: s.emailjs.publicKey,
      emailjs_service_id: s.emailjs.serviceId,
      emailjs_client_template: s.emailjs.clientTemplateId,
      emailjs_owner_template: s.emailjs.ownerTemplateId,
      whatsapp_webhook_enabled: s.whatsappWebhook.enabled ? "1" : "0",
      whatsapp_webhook_url: s.whatsappWebhook.url,
      slot_interval_minutes: String(s.schedule?.slotIntervalMinutes ?? 45),
      reminder_appointment_enabled: s.reminders.appointmentEnabled ? "1" : "0",
      reminder_lead_minutes: String(s.reminders.leadMinutes),
      reminder_haircut_enabled: s.reminders.haircutEnabled ? "1" : "0",
      reminder_haircut_days: String(s.reminders.haircutDays),
      reminder_haircut_hour: String(s.reminders.haircutHour),
      timezone_offset_minutes: String(s.reminders.timezoneOffsetMinutes),
      backend_url: s.backendUrl
    };
  }

  function applyRemoteSettingsToForm(remote) {
    if (!remote || typeof remote !== "object") return;
    const on = (v) => v === "1" || v === "true" || v === true;
    if (remote.brand_name) $("#setBrandName").value = remote.brand_name;
    if (remote.address) $("#setAddress").value = remote.address;
    if (remote.city !== undefined && $("#setCity")) $("#setCity").value = remote.city;
    if (remote.map_lat !== undefined && $("#setMapLat")) $("#setMapLat").value = remote.map_lat;
    if (remote.map_lng !== undefined && $("#setMapLng")) $("#setMapLng").value = remote.map_lng;
    if (remote.owner_name) $("#setOwnerName").value = remote.owner_name;
    if (remote.owner_whatsapp) $("#setOwnerWA").value = remote.owner_whatsapp;
    if (remote.owner_email) $("#setOwnerEmail").value = remote.owner_email;
    if (remote.emailjs_enabled !== undefined) $("#setEjEnabled").checked = on(remote.emailjs_enabled);
    if (remote.emailjs_public_key !== undefined) $("#setEjPublic").value = remote.emailjs_public_key;
    if (remote.emailjs_service_id !== undefined) $("#setEjService").value = remote.emailjs_service_id;
    if (remote.emailjs_client_template !== undefined) $("#setEjClientTpl").value = remote.emailjs_client_template;
    if (remote.emailjs_owner_template !== undefined) $("#setEjOwnerTpl").value = remote.emailjs_owner_template;
    if (remote.whatsapp_webhook_enabled !== undefined) $("#setWaHookEnabled").checked = on(remote.whatsapp_webhook_enabled);
    if (remote.whatsapp_webhook_url !== undefined) $("#setWaHookUrl").value = remote.whatsapp_webhook_url;
    if (remote.slot_interval_minutes !== undefined && $("#setSlotInterval")) $("#setSlotInterval").value = clampInt(remote.slot_interval_minutes, 15, 240, 45);
    if (remote.reminder_appointment_enabled !== undefined) $("#setRemApptEnabled").checked = on(remote.reminder_appointment_enabled);
    if (remote.reminder_lead_minutes !== undefined) $("#setRemLeadMin").value = clampInt(remote.reminder_lead_minutes, 0, 1440, 0);
    if (remote.reminder_haircut_enabled !== undefined) $("#setRemHairEnabled").checked = on(remote.reminder_haircut_enabled);
    if (remote.reminder_haircut_days !== undefined) $("#setRemHairDays").value = clampInt(remote.reminder_haircut_days, 1, 365, 21);
    if (remote.reminder_haircut_hour !== undefined) $("#setRemHairHour").value = clampInt(remote.reminder_haircut_hour, 0, 23, 10);
    if (remote.timezone_offset_minutes !== undefined) {
      $("#setRemTzHours").value = Math.round(clampInt(remote.timezone_offset_minutes, -720, 840, -240) / 60);
    }
    if (remote.backend_url !== undefined && $("#setBackendUrl")) $("#setBackendUrl").value = remote.backend_url;
  }

  async function loadBackendSettings() {
    if (!state.backendAvailable) return;
    try {
      const res = await fetch(apiUrl("/api/settings"), { headers: { "x-admin-pin": state.adminPin } });
      if (!res.ok) return;
      const data = await res.json();
      applyRemoteSettingsToForm(data.settings || {});
    } catch (_) {}
  }

  async function saveSettings(e) {
    e.preventDefault();
    const updated = readSettingsForm();
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(updated));
    state.CFG = loadEffectiveConfig();
    hydrateSettingsForm();

    let remoteOk = null;
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/settings"), {
          method: "PUT",
          headers: { "Content-Type": "application/json", "x-admin-pin": state.adminPin },
          body: JSON.stringify(toRemoteSettings(updated))
        });
        remoteOk = res.ok ? true : res.status === 404 || res.status === 405 ? null : false;
      } catch (_) {
        remoteOk = false;
      }
    }

    if (remoteOk === false) {
      showToast("Guardado en este dispositivo. No se pudo sincronizar con la base de datos.");
    } else if (remoteOk) {
      showToast("Configuración guardada y sincronizada con Cloudflare.");
    } else {
      showToast("Configuración guardada y aplicada a BarberKing.");
    }
    await detectBackend();
    await AD.loadReminders();
  }

  async function testNotifications() {
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/test-notifications"), {
          method: "POST",
          headers: { "x-admin-pin": state.adminPin }
        });
        const data = await res.json();
        showToast(data.message || "Prueba enviada.");
        return;
      } catch (err) {
        showToast("Error: " + err.message);
        return;
      }
    }
    window.open(
      buildWALink(state.CFG.owner.whatsapp, `Prueba de alerta desde ${state.CFG.brandName}. Tu WhatsApp de dueño está vinculado correctamente.`),
      "_blank",
      "noopener"
    );
    showToast("Se abrió WhatsApp de prueba hacia el dueño.");
  }


  Object.assign(AD, {
    hydrateSettingsForm, readSettingsForm, toRemoteSettings,
    applyRemoteSettingsToForm, loadBackendSettings, saveSettings, testNotifications
  });
})(window.BKAdmin);
