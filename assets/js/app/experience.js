window.BKApp = window.BKApp || {};
(function (BK) {
  const {
    ICONS, CFG, state, $, $$, escapeHtml, formatMoney, toISODate,
    formatTime12, minutesToTime, getBookingHref
  } = BK;

  // ── Scroll Reveal, Nav activa, Progreso & Mouse Spotlight ─
  // ── Asesor de Estilo BK ──────────────────────────────────
  const SF_LABELS = {
    focus: { degradado: "Degradados", clasico: "Corte clásico", diseno: "Diseños & barba", color: "Platinados & color" },
    time: { rapido: "30–45 min", normal: "60–90 min", libre: "Sin prisa" },
    vibe: { clasico: "Clásico", atrevido: "Atrevido", elegante: "Elegante" }
  };

  function pickStyleService(key) {
    const ids = {
      fade: "degradado-clasico",
      disenos: "degradado-diseno",
      clasico: "corte-clasico",
      platinado: "platinados",
      color: "colorimetria",
      barba: "barba"
    };
    const patterns = {
      fade: /degradado/i,
      disenos: /diseñ|diseno|tribal/i,
      clasico: /corte/i,
      platinado: /platinad/i,
      color: /color|matiz/i,
      barba: /barba/i
    };
    return (
      CFG.services.find((s) => s.id === ids[key]) ||
      CFG.services.find((s) => patterns[key].test(`${s.name} ${s.category}`)) ||
      CFG.services[0] ||
      null
    );
  }

  function pickStyleBarber(key) {
    const real = CFG.barbers.filter((b) => b.id !== "cualquiera");
    if (!real.length) return CFG.barbers[0] || null;
    const patterns = {
      fade: [/degradado/i, /fade/i, /barber/i, /director/i],
      disenos: [/diseñ|diseno/i, /degradado/i, /director/i, /barber/i],
      clasico: [/clásic|clasic/i, /corte/i, /director/i, /barber/i],
      platinado: [/platinad/i, /color/i, /styling/i],
      color: [/color/i, /platinad/i, /styling/i],
      barba: [/barba/i, /degradado/i, /director/i, /barber/i]
    }[key];
    let best = real[0];
    let bestScore = -1;
    real.forEach((b) => {
      const hay = `${b.role || ""} ${(b.specialties || []).join(" ")}`.toLowerCase();
      const score = patterns.reduce((acc, re) => acc + (re.test(hay) ? 1 : 0), 0);
      if (score > bestScore) {
        best = b;
        bestScore = score;
      }
    });
    return best;
  }

  function findNextSlotFor(service, barberId) {
    if (!service) return null;
    const dates = BK.buildAvailableDates();
    const { openHour, closeHour, slotIntervalMinutes } = CFG.schedule;
    const todayIso = toISODate(new Date());
    for (const dt of dates) {
      const iso = toISODate(dt);
      for (let m = openHour * 60; m + service.duration <= closeHour * 60; m += slotIntervalMinutes) {
        if (!BK.isSlotBusy(iso, m, service.duration, barberId)) {
          const hhmm = minutesToTime(m);
          const dayLabel = iso === todayIso ? "Hoy" : dt.toLocaleDateString("es-ES", { weekday: "short", day: "numeric" });
          return { iso, time: hhmm, label: `${dayLabel} · ${formatTime12(hhmm)}` };
        }
      }
    }
    return null;
  }

  function buildStyleRecommendation(choices) {
    let key = "clasico";
    if (choices.focus === "color") {
      key = choices.vibe === "atrevido" ? "platinado" : "color";
    } else if (choices.focus === "diseno") {
      key = choices.time === "rapido" && choices.vibe === "clasico" ? "barba" : "disenos";
    } else if (choices.focus === "clasico") {
      key = choices.vibe === "atrevido" ? "disenos" : "clasico";
    } else if (choices.focus === "degradado") {
      key = choices.vibe === "atrevido" ? "disenos" : "fade";
    }

    const service = pickStyleService(key);
    const barber = pickStyleBarber(key);
    const slot = service ? findNextSlotFor(service, barber ? barber.id : "cualquiera") : null;
    const reason = {
      fade: "Tu elección pide un degradado limpio y versátil: transición precisa a máquina y navaja con un acabado que aguanta semanas.",
      disenos: "Para marcar diferencia: líneas geométricas y diseños a mano alzada a navaja con contraste definido.",
      clasico: "Lo clásico nunca falla: tijera, proporciones limpias y un acabado prolijo para cualquier ocasión.",
      platinado: "Un look de alto impacto: decoloración controlada y matiz silver o blanco platinado uniforme.",
      color: "Un look con carácter: colorimetría profesional, neutralización de subtonos y acabado brillante.",
      barba: "Perfilado y rebaje de barba a máquina y navaja con simetría limpia."
    }[key];
    const code = [
      SF_LABELS.focus[choices.focus] || "—",
      SF_LABELS.time[choices.time] || "—",
      SF_LABELS.vibe[choices.vibe] || "—"
    ].join(" · ");
    return { key, service, barber, slot, reason, code };
  }

  function initStyleFinder() {
    const root = $("#styleFinder");
    if (!root || !CFG.services.length) return;
    const q = (sel) => root.querySelector(sel);
    const qa = (sel) => Array.from(root.querySelectorAll(sel));
    const stepEls = qa("[data-sf-step]");
    const labelEl = q("#sfStepLabel");
    const fillEl = q("#sfProgressFill");
    const resetBtn = q("#sfReset");
    const idleEl = q("#sfIdle");
    const resultEl = q("#sfResult");
    const frameEl = q(".sf-frame");
    const stageEl = q(".sf-stage");
    const stateEl = q("#sfTelemetryState");
    const codeEl = q("#sfTelemetryCode");

    const choices = { focus: null, time: null, vibe: null };
    let current = 0;
    let scanTimer = null;

    const setTelemetry = (state, code) => {
      if (stateEl) stateEl.textContent = state;
      if (codeEl && code !== undefined) codeEl.textContent = code;
    };

    const updateChrome = () => {
      if (labelEl) labelEl.textContent = `Paso 0${current + 1} / 03`;
      if (fillEl) fillEl.style.width = `${((current + 1) / 3) * 100}%`;
      stepEls.forEach((el, idx) => el.classList.toggle("is-active", idx === current));
      if (resetBtn) resetBtn.hidden = !Object.values(choices).some(Boolean);
    };

    const showStep = (idx) => {
      current = Math.max(0, Math.min(stepEls.length - 1, idx));
      updateChrome();
      setTelemetry("En espera", `SYS-0${current + 1}`);
    };

    const reset = () => {
      clearTimeout(scanTimer);
      choices.focus = choices.time = choices.vibe = null;
      qa(".sf-option").forEach((o) => o.classList.remove("is-selected"));
      frameEl?.classList.remove("is-scanning");
      if (resultEl) {
        resultEl.hidden = true;
        resultEl.innerHTML = "";
      }
      if (idleEl) idleEl.hidden = false;
      current = 0;
      updateChrome();
      setTelemetry("En espera", "SYS-01");
    };

    const renderResult = (rec) => {
      const s = rec.service;
      if (!s || !resultEl) return;
      const b = rec.barber;
      const bookUrl = `${getBookingHref()}?service=${encodeURIComponent(s.id)}${b ? `&barber=${encodeURIComponent(b.id)}` : ""}`;
      resultEl.innerHTML = `
        <div class="sf-result-media">
          <img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.name)}" loading="lazy" decoding="async" />
          <span class="sf-match-pill">${ICONS.spark} Match BarberKing</span>
          <span class="sf-result-badge">${escapeHtml(s.badge || "Recomendado")}</span>
        </div>
        <div class="sf-result-body">
          <span class="sf-result-cat">${escapeHtml(s.category || "Servicio")} · ${s.duration} min</span>
          <h3 class="sf-result-name">${escapeHtml(s.name)}</h3>
          <p class="sf-result-desc">${escapeHtml(s.description)}</p>
          <p class="sf-result-reason">${escapeHtml(rec.reason)}</p>
          <div class="sf-result-meta">
            <span class="sf-chip gold">${formatMoney(s.price)}</span>
            <span class="sf-chip">${ICONS.clock} ${s.duration} min</span>
            ${rec.slot ? `<span class="sf-chip">${ICONS.cal} Próximo: ${escapeHtml(rec.slot.label)}</span>` : ""}
          </div>
          ${
            b
              ? `<div class="sf-barber">
                  <img src="${escapeHtml(b.image)}" alt="${escapeHtml(b.name)}" loading="lazy" />
                  <div>
                    <small>Maestro sugerido</small>
                    <strong>${escapeHtml(b.name)}</strong>
                    <span>${escapeHtml(b.role || "")}</span>
                  </div>
                </div>`
              : ""
          }
          <div class="sf-result-actions">
            <a href="${bookUrl}" class="btn btn-gold">Reservar este estilo ${ICONS.arrowRight}</a>
            <button type="button" class="btn btn-glass" data-sf-restart>Probar otra combinación</button>
          </div>
        </div>`;
      resultEl.querySelector("[data-sf-restart]")?.addEventListener("click", reset);
    };

    const runAnalysis = () => {
      clearTimeout(scanTimer);
      frameEl?.classList.add("is-scanning");
      setTelemetry("Analizando…", "BK-SCAN");
      if (resultEl) resultEl.hidden = true;
      if (idleEl) idleEl.hidden = false;
      scanTimer = setTimeout(() => {
        const rec = buildStyleRecommendation(choices);
        renderResult(rec);
        frameEl?.classList.remove("is-scanning");
        if (idleEl) idleEl.hidden = true;
        if (resultEl) resultEl.hidden = false;
        if (labelEl) labelEl.textContent = "Análisis completo";
        if (fillEl) fillEl.style.width = "100%";
        if (resetBtn) resetBtn.hidden = false;
        setTelemetry("Match encontrado", rec.code);
        if (window.matchMedia("(max-width: 980px)").matches) {
          stageEl?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 850);
    };

    qa(".sf-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stepEl = btn.closest("[data-sf-step]");
        const group = stepEl?.dataset.sfGroup;
        if (!group) return;
        choices[group] = btn.dataset.sfValue;
        stepEl.querySelectorAll(".sf-option").forEach((o) => o.classList.toggle("is-selected", o === btn));
        const idx = stepEls.indexOf(stepEl);
        if (idx < stepEls.length - 1) {
          setTimeout(() => showStep(idx + 1), 160);
        } else {
          runAnalysis();
        }
      });
    });

    qa("[data-sf-back]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearTimeout(scanTimer);
        frameEl?.classList.remove("is-scanning");
        showStep(current - 1);
      });
    });

    resetBtn?.addEventListener("click", reset);
    reset();
  }

  // ── El Ritual (scroll narrativo) ─────────────────────────
  function initRitual() {
    const layout = $("[data-ritual]");
    if (!layout) return;
    const steps = Array.from(layout.querySelectorAll("[data-ritual-step]"));
    const imgs = Array.from(layout.querySelectorAll("[data-ritual-img]"));
    const segs = Array.from(layout.querySelectorAll("[data-ritual-seg]"));
    const numEl = $("#ritualNum");
    const labelEl = $("#ritualLabel");
    if (!steps.length) return;

    const setActive = (idx) => {
      steps.forEach((s, i) => s.classList.toggle("is-active", i === idx));
      imgs.forEach((img, i) => img.classList.toggle("is-active", i === idx));
      segs.forEach((seg, i) => seg.classList.toggle("is-done", i <= idx));
      if (numEl) numEl.textContent = String(idx + 1).padStart(2, "0");
      if (labelEl) labelEl.textContent = steps[idx].dataset.ritualLabel || "";
    };

    const pick = () => {
      const mid = window.innerHeight / 2;
      let best = 0;
      let bestDist = Infinity;
      steps.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      setActive(best);
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(pick, { threshold: [0.05, 0.25, 0.5, 0.75] });
      steps.forEach((s) => observer.observe(s));
      window.addEventListener("resize", pick, { passive: true });
    }
    setActive(0);
  }

  // ── Botones magnéticos (solo puntero fino) ────────────────
  function initMagnetic() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    $$(".hero-buttons .btn, .cta-band .btn, .ritual-step .btn, [data-magnetic]").forEach((el) => {
      if (el.dataset.magnetBound) return;
      el.dataset.magnetBound = "1";
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 10;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 8;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  // ── Pulido: contadores animados + volver arriba ───────────
  function initPolish() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const counters = $$("[data-count]");

    const animateCounter = (el) => {
      if (el.dataset.countDone) return;
      el.dataset.countDone = "1";
      const target = Number(el.dataset.count);
      if (!Number.isFinite(target) || reduced) {
        el.textContent = el.dataset.display || String(target);
        return;
      }
      const prefix = el.dataset.prefix || "";
      const suffix = el.dataset.suffix || "";
      const decimals = Number(el.dataset.decimals || 0);
      const duration = 1200;
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const value = target * eased;
        el.textContent = prefix + value.toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = el.dataset.display || prefix + target.toFixed(decimals) + suffix;
      };
      requestAnimationFrame(tick);
    };

    if (counters.length && "IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            obs.unobserve(entry.target);
          }
        }),
        { threshold: 0.4 }
      );
      counters.forEach((el) => obs.observe(el));
    } else {
      counters.forEach(animateCounter);
    }

    const backTop = $("#backToTop");
    if (backTop) {
      const updateBackTop = () => backTop.classList.toggle("visible", window.scrollY > 720);
      updateBackTop();
      window.addEventListener("scroll", updateBackTop, { passive: true });
      backTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      });
    }
  }

  // ── Lightbox de trabajos reales ──────────────────────────
  function initLightbox() {
    const items = $$("[data-lightbox]");
    const box = $("#bkLightbox");
    if (!items.length || !box) return;

    const img = $("#lbImage");
    const title = $("#lbTitle");
    const caption = $("#lbCaption");
    let index = 0;
    let opener = null;

    const show = (i) => {
      index = (i + items.length) % items.length;
      const item = items[index];
      img.src = item.dataset.full || item.querySelector("img")?.src || "";
      img.alt = item.dataset.alt || "";
      title.textContent = item.dataset.title || "";
      caption.textContent = item.dataset.caption || "";
    };
    const open = (i, trigger) => {
      opener = trigger;
      show(i);
      box.hidden = false;
      document.body.style.overflow = "hidden";
      $("#lbClose")?.focus();
    };
    const close = () => {
      box.hidden = true;
      document.body.style.overflow = "";
      opener?.focus();
    };

    items.forEach((item, i) => item.addEventListener("click", () => open(i, item)));
    $("#lbClose")?.addEventListener("click", close);
    $("#lbPrev")?.addEventListener("click", () => show(index - 1));
    $("#lbNext")?.addEventListener("click", () => show(index + 1));
    box.addEventListener("click", (e) => { if (e.target === box) close(); });
    document.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") show(index - 1);
      else if (e.key === "ArrowRight") show(index + 1);
    });
  }

  function setupInteractions() {
    const revealEls = $$(".reveal");
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("in-view");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
      );
      revealEls.forEach((el) => observer.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("in-view"));
    }

    document.addEventListener("mousemove", (e) => {
      const card = e.target.closest?.(".spot-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });

    const hero = $("#inicio");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (hero && finePointer && !reduceMotion) {
      hero.addEventListener(
        "pointermove",
        (e) => {
          const r = hero.getBoundingClientRect();
          hero.style.setProperty("--hx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
          hero.style.setProperty("--hy", `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
        },
        { passive: true }
      );
    }

    const navbar = $("#navbar");
    const progressBar = $("#scrollProgress");
    const navLinks = $$(".nav-pill-menu a[data-nav]");
    const sections = ["servicios", "experiencia", "barberos", "resenas", "ubicacion", "faq"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const railLinks = $$(".section-rail a[data-rail]");
    const railSections = railLinks.map((a) => document.getElementById(a.dataset.rail)).filter(Boolean);

    let ticking = false;
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      navbar?.classList.toggle("scrolled", y > 28);
      const showFloating = y > 420;
      $("#floatingBookBtn")?.classList.toggle("visible", showFloating);
      $("#floatingWaBtn")?.classList.toggle("visible", showFloating);

      if (hero && !reduceMotion) {
        const shift = Math.min(y, window.innerHeight) * 0.16;
        hero.style.setProperty("--hero-parallax", `${shift.toFixed(1)}px`);
      }

      if (progressBar) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        progressBar.style.setProperty("--scroll", ratio.toFixed(4));
      }

      let currentId = "";
      let railId = "";
      const probe = y + window.innerHeight * 0.32;
      for (const sec of sections) {
        if (sec.offsetTop <= probe) currentId = sec.id;
      }
      for (const sec of railSections) {
        if (sec.offsetTop <= probe) railId = sec.id;
      }
      navLinks.forEach((link) => {
        const isActive = link.dataset.nav === currentId;
        link.classList.toggle("active", isActive);
        if (isActive) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      railLinks.forEach((link) => {
        const isActive = link.dataset.rail === railId;
        link.classList.toggle("is-active", isActive);
        if (isActive) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      ticking = false;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(onScroll);
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();

    const menuBtn = $("#mobileMenuBtn");
    const drawer = $("#mobileDrawer");
    const setDrawer = (open) => {
      if (!drawer) return;
      drawer.classList.toggle("open", open);
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      menuBtn?.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn?.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      document.body.style.overflow = open ? "hidden" : "";
    };
    menuBtn?.addEventListener("click", () => {
      setDrawer(!drawer.classList.contains("open"));
    });
    $("#mobileMenuClose")?.addEventListener("click", () => {
      setDrawer(false);
      menuBtn?.focus();
    });
    $$(".drawer-link, .drawer-cta").forEach((link) => {
      link.addEventListener("click", () => setDrawer(false));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setDrawer(false);
    });

    const dateStrip = $("#dateStrip");
    $("#dateScrollPrev")?.addEventListener("click", () => {
      dateStrip?.scrollBy({ left: -260, behavior: "smooth" });
    });
    $("#dateScrollNext")?.addEventListener("click", () => {
      dateStrip?.scrollBy({ left: 260, behavior: "smooth" });
    });

    $$(".step-tab").forEach((item) => {
      item.addEventListener("click", () => {
        const target = Number(item.dataset.step);
        if (target === 4 && !state.selectedTime) {
          showToast("Primero elige una fecha y horario disponible.");
          return;
        }
        BK.goToStep(target);
      });
    });

    $$(".slot-period-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.slotPeriod = btn.dataset.period || "all";
        $$(".slot-period-btn").forEach((b) => b.classList.toggle("active", b === btn));
        BK.renderTimeSlots();
      });
    });

    const savedChip = $("#savedProfileChip");
    if (savedChip) {
      try {
        const profile = JSON.parse(localStorage.getItem(CLIENT_PROFILE_KEY) || "null");
        if (profile && profile.name && profile.email) {
          savedChip.style.display = "inline-flex";
          savedChip.textContent = `Usar mis datos (${profile.name.split(" ")[0]})`;
          savedChip.addEventListener("click", () => {
            $("#clientName").value = profile.name || "";
            if (profile.country) $("#phoneCountry").value = profile.country;
            $("#clientPhone").value = profile.phone || "";
            $("#clientEmail").value = profile.email || "";
            showToast("Datos cargados en 1 clic.");
          });
        }
      } catch (_) {}
    }

    $("#nextToStep2")?.addEventListener("click", () => BK.goToStep(2));
    $("#nextToStep3")?.addEventListener("click", () => BK.goToStep(3));
    $("#nextToStep4")?.addEventListener("click", () => {
      if (!state.selectedDate || !state.selectedTime) {
        showToast("Selecciona un horario disponible para continuar.");
        return;
      }
      BK.goToStep(4);
    });
    $$("[data-prev]").forEach((btn) => btn.addEventListener("click", () => BK.goToStep(Number(btn.dataset.prev))));
    $("#bookingForm")?.addEventListener("submit", BK.handleConfirmBooking);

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

    initPolish();
    initLightbox();
    initMagnetic();
  }

  Object.assign(BK, {
    initStyleFinder,
    initRitual,
    setupInteractions
  });
})(window.BKApp);