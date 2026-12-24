<?php
/**
 * Paso 03 — Selección de Fecha y Horario Disponible (Responsive)
 */
?>
              <!-- STEP 3 -->
              <div class="step-panel" data-panel="3">
                <h3 class="stage-title">Fecha y horario disponible</h3>
                <p class="stage-sub">Los bloques ocupados se deshabilitan automáticamente según duración.</p>

                <div class="field-label-row">
                  <span class="field-label">Fecha disponible</span>
                  <div class="date-scroll-controls" aria-label="Desplazar fechas">
                    <button type="button" class="date-scroll-btn" id="dateScrollPrev" aria-label="Fechas anteriores">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                    </button>
                    <button type="button" class="date-scroll-btn" id="dateScrollNext" aria-label="Fechas siguientes">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                    </button>
                  </div>
                </div>
                <div class="date-strip-wrap">
                  <div class="date-strip" id="dateStrip"></div>
                </div>

                <div class="field-label-row">
                  <span class="field-label">Horarios libres</span>
                  <div class="slots-legend" aria-hidden="true">
                    <span><i class="free"></i>Libre</span>
                    <span><i class="sel"></i>Elegido</span>
                    <span><i class="busy"></i>Ocupado</span>
                  </div>
                </div>
                <div class="slots-empty" id="slotsEmptyBanner" style="display:none;"></div>
                <div class="slots-grid" id="slotsGrid"></div>

                <div class="booking-nav">
                  <button type="button" class="btn btn-glass" data-prev="2">← Volver</button>
                  <button type="button" class="btn btn-gold" id="nextToStep4">
                    Completar mis datos
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                  </button>
                </div>
              </div>
