<?php
/**
 * Paso 01 — Selección de Servicio.
 */
?>
              <!-- PASO 1 -->
              <div class="step-panel active" data-panel="1">
                <div class="step-heading">
                  <div>
                    <h3 class="stage-title">Elige tu servicio</h3>
                    <p class="stage-sub">Selecciona la experiencia que deseas reservar hoy en <?= h($bkConfig['brandName'] ?? 'BarberKing') ?>.</p>
                  </div>
                  <span class="stage-chip"><?= bk_icon('scissors', 14) ?> 01 / 04</span>
                </div>
                <div class="pick-services" id="bookingServicesGrid"></div>
                <div class="booking-nav">
                  <span class="booking-nav-hint"><?= bk_icon('shield', 15) ?> Reserva segura · Sin pagos online</span>
                  <button type="button" class="btn btn-gold" id="nextToStep2">
                    Elegir maestro
                    <?= bk_icon('arrow-right', 16) ?>
                  </button>
                </div>
              </div>
