<?php
/**
 * Sección Hero minimalista + barra de información rápida.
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
            Alta Barbería · Reserva en línea
          </div>
          <h1 class="hero-title">
            El arte del corte,<br />
            elevado al <em>futuro.</em>
          </h1>
        </div>

        <div class="hero-side">
          <p>
            Cortes de precisión, rituales de barba y reserva instantánea en menos de un minuto, sin esperas.
          </p>
          <div class="hero-buttons">
            <a href="agendar.php" class="btn btn-gold">
              <?= bk_icon('calendar', 17) ?>
              Agendar cita
            </a>
            <a href="#servicios" class="btn btn-glass">Ver servicios</a>
          </div>
        </div>
      </div>

      <!-- Barra de información rápida -->
      <div class="hero-dock hero-dock-clean">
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
          <a href="agendar.php" class="dock-next-link" id="dockNextSlotLink">
            <div class="dock-icon"><?= bk_icon('calendar', 18) ?></div>
            <div>
              <small>Próximo cupo libre</small>
              <strong class="mono" id="dockNextSlot">Disponible hoy</strong>
            </div>
          </a>
        </div>
      </div>
    </div>
  </section>
