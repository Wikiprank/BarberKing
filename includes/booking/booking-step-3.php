<?php
/**
 * Paso 03 — Selección de Fecha y Horario Disponible (responsive).
 */
?>
              <!-- PASO 3 -->
              <div class="step-panel" data-panel="3">
                <div class="step-heading">
                  <div>
                    <h3 class="stage-title">Fecha y horario disponible</h3>
                    <p class="stage-sub">Los bloques ocupados se deshabilitan automáticamente según la duración del servicio.</p>
                  </div>
                  <span class="stage-chip"><?= bk_icon('calendar', 14) ?> 03 / 04</span>
                </div>

                <div class="field-label-row">
                  <span class="field-label">Fecha disponible</span>
                  <div class="date-scroll-controls" aria-label="Desplazar fechas">
                    <button type="button" class="date-scroll-btn" id="dateScrollPrev" aria-label="Fechas anteriores">
                      <?= bk_icon('chevron-left', 14) ?>
                    </button>
                    <button type="button" class="date-scroll-btn" id="dateScrollNext" aria-label="Fechas siguientes">
                      <?= bk_icon('chevron-right', 14) ?>
                    </button>
                  </div>
                </div>
                <div class="date-strip-wrap">
                  <div class="date-strip" id="dateStrip"></div>
                </div>

                <div class="field-label-row">
                  <span class="field-label">Horarios libres</span>
                  <span class="slots-free-count" id="slotsFreeCount"></span>
                </div>
                <div class="slots-toolbar">
                  <div class="slot-period-pills" role="group" aria-label="Filtrar por jornada">
                    <button type="button" class="slot-period-btn active" data-period="all">Todos</button>
                    <button type="button" class="slot-period-btn" data-period="morning">Mañana</button>
                    <button type="button" class="slot-period-btn" data-period="afternoon">Tarde</button>
                    <button type="button" class="slot-period-btn" data-period="evening">Noche</button>
                  </div>
                  <div class="slots-legend" aria-hidden="true">
                    <span><i class="free"></i>Libre</span>
                    <span><i class="sel"></i>Elegido</span>
                    <span><i class="busy"></i>Ocupado</span>
                  </div>
                </div>
                <div class="slots-empty" id="slotsEmptyBanner" style="display:none;"></div>
                <div class="slots-grid" id="slotsGrid"></div>

                <div class="booking-nav">
                  <button type="button" class="btn btn-glass" data-prev="2"><?= bk_icon('arrow-left', 15) ?> Volver</button>
                  <button type="button" class="btn btn-gold" id="nextToStep4">
                    Completar mis datos
                    <?= bk_icon('arrow-right', 16) ?>
                  </button>
                </div>
              </div>
