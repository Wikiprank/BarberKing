<?php
/**
 * Sección Hero + Floating Luxury HUD Dock
 */
?>
  <!-- ═══ HERO ═══ -->
  <section class="hero" id="inicio">
    <div class="hero-bg">
      <img src="images/hero-barbershop.jpg" alt="Salón futurista de lujo BarberKing" />
    </div>

    <div class="container">
      <div class="hero-grid-layout">
        <div>
          <div class="hero-eyebrow">
            <span class="live-dot"></span>
            Agenda Digital Abierta · Confirmación 4×
          </div>
          <h1 class="hero-title">
            El arte del corte,<br />
            elevado al <em>futuro.</em>
          </h1>
        </div>

        <div class="hero-side">
          <p>
            Arquitectura de precisión, rituales de autor y una reserva instantánea que notifica por
            <strong>WhatsApp y correo electrónico</strong> tanto al dueño de BarberKing como a ti.
          </p>
          <div class="hero-buttons">
            <a href="#agendar" class="btn btn-gold">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              Agendar mi cita
            </a>
            <a href="#servicios" class="btn btn-glass">Ver colección</a>
          </div>
        </div>
      </div>

      <!-- Floating Luxury HUD Dock -->
      <div class="hero-dock">
        <div class="dock-item">
          <div class="dock-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          </div>
          <div>
            <small>Horario</small>
            <strong id="dockHours"><?= h($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10–21h') ?></strong>
          </div>
        </div>

        <div class="dock-item">
          <div class="dock-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </div>
          <div>
            <small>Calificación</small>
            <strong class="mono">4.9 / 5.0 · +2.4K</strong>
          </div>
        </div>

        <div class="dock-item">
          <div class="dock-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          </div>
          <div>
            <small>WhatsApp + Correo</small>
            <strong>Dueño &amp; Cliente</strong>
          </div>
        </div>

        <div class="dock-item">
          <div class="dock-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          </div>
          <div>
            <small>Ubicación</small>
            <strong id="dockLocation"><?= h($bkConfig['city'] ?? 'Distrito Diseño') ?></strong>
          </div>
        </div>

        <a href="#agendar" class="btn btn-outline-gold btn-sm">
          Próximo cupo
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </a>
      </div>
    </div>
  </section>
