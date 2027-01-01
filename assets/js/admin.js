/**
 * ============================================================
 *  BARBERKING — ORQUESTADOR DEL PANEL DEL DUEÑO
 * ============================================================
 */
(function (AD) {
  const { SESSION_PIN_KEY, state, $, $$, showToast, apiUrl } = AD;

  async function tryLogin(pin) {
    if (!state.backendAvailable) {
      await AD.detectBackend();
    }
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/bookings?limit=1"), { headers: { "x-admin-pin": pin } });
        if (!res.ok) return false;
      } catch (_) {
        return false;
      }
    } else {
      // Sin backend no se acepta un PIN por defecto: solo el configurado explícitamente.
      if (!state.CFG.adminPin || pin !== state.CFG.adminPin) return false;
    }
    state.adminPin = pin;
    sessionStorage.setItem(SESSION_PIN_KEY, pin);
    try { localStorage.setItem(SESSION_PIN_KEY, pin); } catch (_) {}
    $("#loginScreen").style.display = "none";
    $("#dashboardScreen").style.display = "block";
    $("#logoutBtn").style.display = "inline-flex";
    const today = $("#dashToday");
    if (today) {
      const label = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
      today.textContent = label.charAt(0).toUpperCase() + label.slice(1);
    }
    AD.hydrateSettingsForm();
    AD.hydrateScheduleForm?.();
    await Promise.all([
      AD.loadBackendSettings(),
      AD.loadSchedule?.(),
      AD.loadBookings(),
      AD.loadReminders(),
      AD.loadPayroll()
    ]);
    await Promise.all([AD.loadAgenda?.(), AD.loadClients?.()]);
    markSynced();
    AD.checkConnection?.();
    startAutoRefresh();
    return true;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    try { localStorage.removeItem(SESSION_PIN_KEY); } catch (_) {}
    stopAutoRefresh();
    state.adminPin = "";
    state.allBookings = [];
    state.allReminders = [];
    state.reminderSettings = null;
    state.remindersAvailable = false;
    state.payments = [];
    state.paymentsAvailable = false;
    $("#dashboardScreen").style.display = "none";
    $("#loginScreen").style.display = "block";
    $("#logoutBtn").style.display = "none";
    const pinInput = $("#pinInput");
    if (pinInput) {
      pinInput.value = "";
      pinInput.focus();
    }
  }

  let refreshTimer = null;
  let refreshing = false;
  let lastSyncAt = null;

  function markSynced() {
    lastSyncAt = Date.now();
    const label = $("#dashSyncLabel");
    if (label) label.textContent = "Sincronizado ahora";
  }

  function stopAutoRefresh() {
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
  }

  function startAutoRefresh() {
    stopAutoRefresh();
    refreshTimer = setInterval(() => {
      if (document.visibilityState === "visible" && state.adminPin && !refreshing) {
        refreshAll(false);
      }
    }, 20000);
  }

  async function refreshAll(notify = false) {
    if (refreshing || !state.adminPin) return;
    refreshing = true;
    try {
      await Promise.all([
        AD.loadBookings(),
        AD.loadReminders(),
        AD.loadPayroll(),
        AD.loadCustomReminders?.(),
        AD.loadAgenda?.(),
        AD.loadClients?.()
      ]);
      markSynced();
      if (notify) showToast("Datos actualizados.");
    } catch (_) {
      const label = $("#dashSyncLabel");
      if (label) label.textContent = "Error al sincronizar · reintenta";
    } finally {
      refreshing = false;
    }
  }

  function setupReveal() {
    const els = $$(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    els.forEach((el) => observer.observe(el));
  }

  function bindEvents() {
    const themeBtn = $("#themeToggle");
    const syncThemeUi = () => {
      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      if (themeBtn) {
        const label = isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro";
        themeBtn.setAttribute("aria-label", label);
        themeBtn.setAttribute("title", label);
        themeBtn.setAttribute("aria-pressed", isLight ? "true" : "false");
      }
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", isLight ? "#f6f5f1" : "#08080a");
    };
    syncThemeUi();
    themeBtn?.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      if (next === "light") document.documentElement.setAttribute("data-theme", "light");
      else document.documentElement.removeAttribute("data-theme");
      try { localStorage.removeItem("barberking_theme"); } catch (_) {}
      syncThemeUi();
    });

    $("#loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      $("#loginErr").style.display = "none";
      if (!(await tryLogin($("#pinInput").value.trim()))) {
        $("#loginErr").textContent = "PIN incorrecto. Verifica tu acceso de administrador.";
        $("#loginErr").style.display = "block";
      }
    });
    $("#pinToggle")?.addEventListener("click", () => {
      const input = $("#pinInput");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      $("#pinToggle").setAttribute("aria-label", show ? "Ocultar PIN" : "Mostrar u ocultar PIN");
      $("#pinToggle").setAttribute("aria-pressed", show ? "true" : "false");
      input.focus();
    });
    $("#logoutBtn").addEventListener("click", logout);
    $("#refreshBtn").addEventListener("click", () => refreshAll(true));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && state.adminPin && !refreshing) refreshAll(false);
    });
    window.addEventListener("focus", () => {
      if (state.adminPin && !refreshing) refreshAll(false);
    });
    $("#testNotifBtn").addEventListener("click", AD.testNotifications);
    $("#runRemindersBtn")?.addEventListener("click", AD.runReminders);
    AD.bindPayrollEvents?.();
    AD.bindCustomReminderEvents?.();
    AD.bindMaintenanceEvents?.();
    AD.bindAgendaEvents?.();
    AD.bindScheduleEvents?.();
    AD.bindClientEvents?.();
    $("#searchInput").addEventListener("input", AD.renderTable);
    $("#settingsForm").addEventListener("submit", AD.saveSettings);

    $$("[data-tab]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        $$("[data-tab]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        ["bookings", "agenda", "schedule", "clients", "payroll", "reminders", "settings"].forEach((name) => {
          const panel = $("#tab" + name.charAt(0).toUpperCase() + name.slice(1));
          if (panel) panel.style.display = name === tab ? "block" : "none";
        });
        if (tab === "reminders") Promise.all([AD.loadReminders(), AD.loadCustomReminders?.()]);
        if (tab === "payroll") AD.loadPayroll();
        if (tab === "agenda") AD.loadAgenda?.();
        if (tab === "schedule") AD.loadSchedule?.();
        if (tab === "clients") AD.loadClients?.();
        if (tab === "settings") AD.checkConnection?.();
      })
    );
    $$("[data-filter]").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("[data-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.currentFilter = btn.dataset.filter;
        AD.renderTable();
      })
    );
  }

  AD.logout = logout;
  AD.refreshAll = refreshAll;

  document.addEventListener("DOMContentLoaded", async () => {
    setupReveal();
    await AD.detectBackend();
    bindEvents();
    if (state.adminPin) await tryLogin(state.adminPin);
  });
})(window.BKAdmin);
