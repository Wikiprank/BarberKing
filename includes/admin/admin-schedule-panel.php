<?php
/**
 * Pestaña: Horarios de la barbería (días de trabajo y horas de atención).
 */
?>
      <!-- PESTAÑA: HORARIOS -->
      <div id="tabSchedule" class="panel-box" style="display:none;">
        <form id="scheduleForm" class="schedule-form" novalidate>
          <div class="settings-grid">
            <section class="settings-card">
              <div class="settings-card-head">
                <div>
                  <h3>Días de trabajo</h3>
                  <p class="hint">Marca los días que la barbería atiende. Los días desmarcados no aceptan reservas.</p>
                </div>
              </div>
              <div class="schedule-days" role="group" aria-label="Días de trabajo">
                <label class="schedule-day"><input type="checkbox" id="schDay1" data-day="1" /> <span>Lunes</span></label>
                <label class="schedule-day"><input type="checkbox" id="schDay2" data-day="2" /> <span>Martes</span></label>
                <label class="schedule-day"><input type="checkbox" id="schDay3" data-day="3" /> <span>Miércoles</span></label>
                <label class="schedule-day"><input type="checkbox" id="schDay4" data-day="4" /> <span>Jueves</span></label>
                <label class="schedule-day"><input type="checkbox" id="schDay5" data-day="5" /> <span>Viernes</span></label>
                <label class="schedule-day"><input type="checkbox" id="schDay6" data-day="6" /> <span>Sábado</span></label>
                <label class="schedule-day"><input type="checkbox" id="schDay0" data-day="0" /> <span>Domingo</span></label>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <div>
                  <h3>Horario de atención</h3>
                  <p class="hint">Desde qué hora abre hasta qué hora cierra y cada cuánto se ofrecen los turnos.</p>
                </div>
              </div>
              <div class="settings-fields">
                <div class="field"><label for="schOpenHour">Hora de apertura (0-23)</label><input type="number" id="schOpenHour" min="0" max="23" step="1" value="10" inputmode="numeric" /></div>
                <div class="field"><label for="schCloseHour">Hora de cierre (1-24)</label><input type="number" id="schCloseHour" min="1" max="24" step="1" value="21" inputmode="numeric" /></div>
                <div class="field"><label for="schSlotInterval">Espera entre cortes / intervalo de horarios (minutos)</label><input type="number" id="schSlotInterval" min="15" max="240" step="5" value="45" inputmode="numeric" /></div>
                <p class="hint schedule-preview" id="schedulePreview" aria-live="polite"></p>
              </div>
            </section>
          </div>
          <div class="settings-savebar">
            <p>Estos horarios se aplican a la agenda online y a la validación de reservas. Para vacaciones o bloqueos puntuales usa <strong>Agenda semanal</strong>.</p>
            <button type="submit" class="btn btn-gold">Guardar horarios</button>
          </div>
        </form>
      </div>
