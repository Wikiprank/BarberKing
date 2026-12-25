<?php
/**
 * Sección Reservas: flujo guiado de 4 pasos + resumen en vivo.
 */
$steps = [
    ['n' => 1, 'title' => 'Servicio', 'sub' => 'Elige tu corte'],
    ['n' => 2, 'title' => 'Maestro', 'sub' => 'Especialista'],
    ['n' => 3, 'title' => 'Fecha & Hora', 'sub' => 'Horario libre'],
    ['n' => 4, 'title' => 'Confirmar', 'sub' => 'Tus datos'],
];
?>
  <!-- ═══ RESERVAS ═══ -->
  <section class="section" id="agendar">
    <div class="container">
      <div class="section-head center reveal">
        <div class="kicker">Agenda Online</div>
        <h2 class="display-h2">Reserva tu cita en <em>segundos</em></h2>
        <p class="section-copy section-copy-center">
          Selecciona servicio, barbero, fecha y hora. Recibirás tu pase digital al instante.
        </p>
      </div>

      <div class="booking-shell reveal" id="bookingApp">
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
