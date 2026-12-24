<?php
/**
 * Contenedor principal del Booking Studio (incluye los 4 pasos y resumen)
 */
?>
  <!-- ═══ STUDIO DE RESERVAS ═══ -->
  <section class="section" id="agendar">
    <div class="container">
      <div class="section-head center reveal">
        <div class="kicker">Sistema de Reservas</div>
        <h2 class="display-h2">Asegura tu turno en <em>segundos</em></h2>
        <p class="section-copy" style="max-width:560px;">
          Elige tu servicio, especialista y horario en tiempo real. Al confirmar generamos tu pase VIP
          y activamos las notificaciones para ti y para el dueño de BarberKing.
        </p>
      </div>

      <div class="booking-shell reveal" id="bookingApp">
        <div class="booking-topbar">
          <div class="booking-brand-meta">
            <strong><?= h($bkConfig['brandName'] ?? 'BarberKing') ?> · Booking Studio</strong>
            <span id="headerHoursLabel"><?= h($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10:00 AM – 9:00 PM') ?></span>
          </div>
          <div class="mode-pill" id="connectionModeBadge">
            <span class="live-dot"></span>
            Iniciando sistema…
          </div>
        </div>

        <div id="bookingFlowContainer">
          <div class="step-track" role="tablist" aria-label="Pasos de reserva">
            <div class="step-tab active" data-step="1" role="tab">
              <span class="step-idx">01</span>
              <div>
                <strong>Servicio</strong>
                <small>Colección</small>
              </div>
            </div>
            <div class="step-tab" data-step="2" role="tab">
              <span class="step-idx">02</span>
              <div>
                <strong>Maestro</strong>
                <small>Especialista</small>
              </div>
            </div>
            <div class="step-tab" data-step="3" role="tab">
              <span class="step-idx">03</span>
              <div>
                <strong>Fecha &amp; Hora</strong>
                <small>Cupo real</small>
              </div>
            </div>
            <div class="step-tab" data-step="4" role="tab">
              <span class="step-idx">04</span>
              <div>
                <strong>Confirmar</strong>
                <small>WhatsApp + Email</small>
              </div>
            </div>
          </div>

          <div class="booking-grid">
            <div class="booking-stage">
              <?php require __DIR__ . '/booking-step-1.php'; ?>
              <?php require __DIR__ . '/booking-step-2.php'; ?>
              <?php require __DIR__ . '/booking-step-3.php'; ?>
              <?php require __DIR__ . '/booking-step-4.php'; ?>
            </div>

            <?php require __DIR__ . '/booking-summary.php'; ?>
          </div>
        </div>

        <div class="ticket-view" id="ticketView" style="display:none;"></div>
      </div>
    </div>
  </section>
