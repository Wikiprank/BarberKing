<?php
/**
 * Sección Booking Studio: contenedor de los 4 pasos + resumen en vivo.
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$steps = [
    ['n' => 1, 'title' => 'Servicio', 'sub' => 'Colección'],
    ['n' => 2, 'title' => 'Maestro', 'sub' => 'Especialista'],
    ['n' => 3, 'title' => 'Fecha & Hora', 'sub' => 'Cupo real'],
    ['n' => 4, 'title' => 'Confirmar', 'sub' => 'WhatsApp + Email'],
];
?>
  <!-- ═══ STUDIO DE RESERVAS ═══ -->
  <section class="section" id="agendar">
    <div class="container">
      <div class="section-head center reveal">
        <div class="kicker">Sistema de Reservas</div>
        <h2 class="display-h2">Asegura tu turno en <em>segundos</em></h2>
        <p class="section-copy section-copy-center">
          Elige tu servicio, especialista y horario en tiempo real. Al confirmar generamos tu pase VIP
          y activamos las notificaciones para ti y para el dueño de <?= h($brandName) ?>.
        </p>
      </div>

      <div class="booking-shell reveal" id="bookingApp">
        <div class="booking-topbar">
          <div class="booking-brand-meta">
            <span class="booking-avatar" aria-hidden="true"><?= bk_icon('crown', 18) ?></span>
            <div>
              <strong><?= h($brandName) ?> · Booking Studio</strong>
              <span id="headerHoursLabel"><?= h($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10:00 AM – 9:00 PM') ?></span>
            </div>
          </div>
          <div class="mode-pill" id="connectionModeBadge">
            <span class="live-dot"></span>
            Iniciando sistema…
          </div>
        </div>

        <div id="bookingFlowContainer">
          <div class="step-track" role="tablist" aria-label="Pasos de reserva">
            <?php foreach ($steps as $step): ?>
            <div class="step-tab<?= $step['n'] === 1 ? ' active' : '' ?>" data-step="<?= $step['n'] ?>" role="tab" aria-selected="<?= $step['n'] === 1 ? 'true' : 'false' ?>">
              <span class="step-idx"><?= str_pad((string) $step['n'], 2, '0', STR_PAD_LEFT) ?></span>
              <div>
                <strong><?= h($step['title']) ?></strong>
                <small><?= h($step['sub']) ?></small>
              </div>
            </div>
            <?php endforeach; ?>
          </div>

          <div class="booking-grid">
            <div class="booking-stage">
              <?php require __DIR__ . '/../booking/booking-step-1.php'; ?>
              <?php require __DIR__ . '/../booking/booking-step-2.php'; ?>
              <?php require __DIR__ . '/../booking/booking-step-3.php'; ?>
              <?php require __DIR__ . '/../booking/booking-step-4.php'; ?>
            </div>

            <?php require __DIR__ . '/../booking/booking-summary.php'; ?>
          </div>
        </div>

        <div class="ticket-view" id="ticketView" style="display:none;"></div>
      </div>
    </div>
  </section>
