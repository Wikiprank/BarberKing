/**
 * ============================================================
 *  BARBERKING — ORQUESTADOR DEL PANEL DEL DUEÑO
 * ============================================================
 */
(function (AD) {
  const { SESSION_PIN_KEY, state, $, $$, showToast } = AD;

  async function tryLogin(pin) {
    if (state.backendAvailable) {
      try {
        const res = await fetch(apiUrl("/api/bookings"), { headers: { "x-admin-pin": pin } });
        if (!res.ok) return false;
      } catch (_) {
        return false;
      }
    } else if (pin !== state.CFG.state.adminPin) {
      return false;
    }
    state.adminPin = pin;
    sessionStorage.setItem(SESSION_PIN_KEY, pin);
    $("#loginScreen").style.display = "none";
    $("#dashboardScreen").style.display = "block";
    $("#logoutBtn").style.display = "inline-flex";
    const today = $("#dashToday");
    if (today) {
      const label = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
      today.textContent = label.charAt(0).toUpperCase() + label.slice(1);
    }
    AD.hydrateSettingsForm();
    await AD.loadBackendSettings();
    await AD.loadBookings();
    await AD.loadReminders();
    return true;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    state.adminPin = "";
    state.allBookings = [];
    state.allReminders = [];
    state.reminderSettings = null;
    state.remindersAvailable = false;
    $("#dashboardScreen").style.display = "none";
    $("#loginScreen").style.display = "block";
    $("#logoutBtn").style.display = "none";
    const pinInput = $("#pinInput");
    if (pinInput) {
      pinInput.value = "";
      pinInput.focus();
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
    $("#refreshBtn").addEventListener("click", () =>
      Promise.all([AD.loadBookings(), AD.loadReminders()]).then(() => showToast("Agenda actualizada."))
    );
    $("#testNotifBtn").addEventListener("click", AD.testNotifications);
    $("#runRemindersBtn")?.addEventListener("click", AD.runReminders);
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
        ["bookings", "reminders", "settings"].forEach((name) => {
          const panel = $("#tab" + name.charAt(0).toUpperCase() + name.slice(1));
          if (panel) panel.style.display = name === tab ? "block" : "none";
        });
        if (tab === "reminders") AD.loadReminders();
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

  document.addEventListener("DOMContentLoaded", async () => {
    setupReveal();
    await AD.detectBackend();
    bindEvents();
    if (state.adminPin) await tryLogin(state.adminPin);
  });

  document.addEventListener("DOMContentLoaded", async () => {
    setupReveal();
    await AD.detectBackend();
    bindEvents();
    if (state.adminPin) await tryLogin(state.adminPin);
  });
})(window.BKAdmin);
