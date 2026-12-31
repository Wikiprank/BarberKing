<?php
/**
 * Sección Hero cinematográfica + barra de información rápida.
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$brandUpper = strtoupper($brandName);
?>
  <!-- ═══ HERO ═══ -->
  <section class="hero" id="inicio">
    <div class="hero-bg" aria-hidden="true">
      <img src="images/hero-barbershop.webp" alt="" width="1344" height="756" fetchpriority="high" decoding="async" />
    </div>
    <div class="hero-spot" aria-hidden="true"></div>
    <div class="hero-ghost" aria-hidden="true"><span><?= h($brandUpper) ?></span></div>

    <div class="container">
      <div class="hero-grid-layout">
        <div class="hero-main">
          <div class="hero-eyebrow">
            <span class="live-dot"></span>
            Alta Barbería · Reserva en línea · <span id="heroOpenText">Abierto ahora</span>
          </div>
          <h1 class="hero-title">
            <span class="ht-line"><span class="ht-word" style="--i:0">El</span> <span class="ht-word" style="--i:1">arte</span> <span class="ht-word" style="--i:2">del</span> <span class="ht-word" style="--i:3">corte,</span></span>
            <span class="ht-line"><span class="ht-word" style="--i:4">elevado</span> <span class="ht-word" style="--i:5">al</span> <span class="ht-word" style="--i:6"><em>futuro.</em></span></span>
          </h1>
        </div>

        <div class="hero-side">
          <p>
            Degradados de precisión, cortes clásicos, tribales, matizados y colorimetría, con reserva instantánea en menos de un minuto.
          </p>
          <div class="hero-buttons">
            <a href="agendar.php" class="btn btn-gold">
              <?= bk_icon('calendar', 17) ?>
              Agendar cita
            </a>
            <a href="#estilo" class="btn btn-glass">
              <?= bk_icon('sparkles', 16) ?>
              Descubrir mi estilo
            </a>
          </div>
          <div class="hero-trust">
            <div class="hero-avatars" aria-hidden="true">
              <img src="images/josue-escobar.webp" alt="" width="34" height="34" loading="lazy" />
              <img src="images/barber-2.webp" alt="" width="34" height="34" loading="lazy" />
              <span class="hero-avatars-more">+2K</span>
            </div>
            <span><strong>4.9 / 5</strong> en reseñas · +2,400 cortes con cita previa</span>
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
