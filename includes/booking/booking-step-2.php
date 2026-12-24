<?php
/**
 * Paso 02 — Selección de Maestro / Barbero.
 */
?>
              <!-- PASO 2 -->
              <div class="step-panel" data-panel="2">
                <div class="step-heading">
                  <div>
                    <h3 class="stage-title">Selecciona tu maestro</h3>
                    <p class="stage-sub">Elige tu barbero preferido o deja que asignemos el primer cupo libre.</p>
                  </div>
                  <span class="stage-chip"><?= bk_icon('users', 14) ?> 02 / 04</span>
                </div>
                <div class="pick-barbers" id="bookingBarbersGrid"></div>
                <div class="booking-nav">
                  <button type="button" class="btn btn-glass" data-prev="1"><?= bk_icon('arrow-left', 15) ?> Volver</button>
                  <button type="button" class="btn btn-gold" id="nextToStep3">
                    Elegir fecha y hora
                    <?= bk_icon('arrow-right', 16) ?>
                  </button>
                </div>
              </div>
