<?php
/**
 * Sección Hero + HUD flotante de lujo.
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
?>
  <!-- ═══ HERO ═══ -->
  <section class="hero" id="inicio">
    <div class="hero-bg" aria-hidden="true">
      <img src="images/hero-barbershop.webp" alt="" width="1344" height="756" fetchpriority="high" decoding="async" />
    </div>

    <div class="container">
      <div class="hero-grid-layout">
        <div class="hero-main">
          <div class="hero-eyebrow">
            <span class="live-dot"></span>
            Agenda digital abierta · Confirmación 4×
          </div>
          <h1 class="hero-title">
            El arte del corte,<br />
            elevado al <em>futuro.</em>
          </h1>
        </div>

        <div class="hero-side">
          <p>
            Arquitectura de precisión, rituales de autor y una reserva instantánea que notifica por
            <strong>WhatsApp y correo electrónico</strong> tanto al dueño de <?= h($brandName) ?> como a ti.
          </p>
          <div class="hero-buttons">
            <a href="#agendar" class="btn btn-gold">
              <?= bk_icon('calendar', 17) ?>
              Agendar mi cita
            </a>
            <a href="#servicios" class="btn btn-glass">Ver colección</a>
          </div>
          <div class="hero-trust">
            <div class="hero-avatars" aria-hidden="true">
              <img src="images/barber-1.webp" alt="" width="36" height="36" loading="lazy" />
              <img src="images/barber-2.webp" alt="" width="36" height="36" loading="lazy" />
              <span class="hero-avatars-more">+2K</span>
            </div>
            <span><strong>+2.400 clientes</strong> confían su imagen en BarberKing.</span>
          </div>
        </div>
      </div>

      <!-- HUD flotante de lujo -->
      <div class="hero-dock">
        <div class="dock-item">
          <div class="dock-icon"><?= bk_icon('clock', 18) ?></div>
          <div>
            <small>Horario</small>
            <strong id="dockHours"><?= h($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10–21h') ?></strong>
          </div>
        </div>

        <div class="dock-item">
          <div class="dock-icon"><?= bk_icon('star', 18) ?></div>
          <div>
            <small>Calificación</small>
            <strong class="mono">4.9 / 5.0 · +2.4K</strong>
          </div>
        </div>

        <div class="dock-item">
          <div class="dock-icon"><?= bk_icon('whatsapp', 18) ?></div>
          <div>
            <small>WhatsApp + Correo</small>
            <strong>Dueño &amp; Cliente</strong>
          </div>
        </div>

        <div class="dock-item">
          <div class="dock-icon"><?= bk_icon('pin', 18) ?></div>
          <div>
            <small>Ubicación</small>
            <strong id="dockLocation"><?= h($bkConfig['city'] ?? 'Distrito Diseño') ?></strong>
          </div>
        </div>

        <a href="#agendar" class="btn btn-outline-gold btn-sm dock-cta">
          Próximo cupo
          <?= bk_icon('arrow-right', 16) ?>
        </a>
      </div>
    </div>
  </section>
