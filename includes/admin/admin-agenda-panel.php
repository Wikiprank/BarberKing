<?php
/**
 * Pestaña: Agenda semanal y bloqueos / vacaciones (time_off).
 */
?>
      <!-- PESTAÑA: AGENDA SEMANAL -->
      <div id="tabAgenda" class="panel-box" style="display:none;">
        <div class="toolbar agenda-toolbar">
          <div class="agenda-nav">
            <button type="button" class="icon-btn" id="agendaPrev" aria-label="Semana anterior">←</button>
            <button type="button" class="icon-btn" id="agendaToday">Hoy</button>
            <button type="button" class="icon-btn" id="agendaNext" aria-label="Semana siguiente">→</button>
            <strong id="agendaRangeLabel" class="agenda-range">Semana</strong>
          </div>
          <div class="agenda-filters">
            <label>Barbero
              <select id="agendaBarberFilter" aria-label="Filtrar agenda por barbero">
                <option value="todos">Todos</option>
              </select>
            </label>
          </div>
        </div>

        <div id="agendaWeek" class="agenda-week"></div>

        <div class="agenda-blocks">
          <h3 class="payroll-section-title">Bloqueos de agenda y vacaciones</h3>
          <p class="hint" style="margin:0 0 0.8rem;">Los días u horas bloqueados no se muestran disponibles al reservar y tampoco aceptan citas nuevas.</p>
          <form id="timeOffForm" class="barber-form timeoff-form">
            <div class="barber-form-grid">
              <label>Barbero
                <select id="toBarber">
                  <option value="*">Todo el equipo</option>
                </select>
              </label>
              <label>Desde <input type="date" id="toStart" required /></label>
              <label>Hasta <input type="date" id="toEnd" /></label>
              <label class="check-row timeoff-check"><input type="checkbox" id="toAllDay" checked /> <span>Todo el día</span></label>
              <label data-to-time>Hora inicio <input type="time" id="toStartTime" /></label>
              <label data-to-time>Hora fin <input type="time" id="toEndTime" /></label>
              <label class="cr-full">Motivo (opcional) <input type="text" id="toReason" placeholder="Vacaciones, cita médica, descanso…" /></label>
            </div>
            <div class="barber-form-actions">
              <button type="submit" class="btn btn-gold btn-sm">Guardar bloqueo</button>
            </div>
          </form>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Barbero</th>
                  <th>Desde / Hasta</th>
                  <th>Horario</th>
                  <th>Motivo</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody id="timeOffBody"></tbody>
            </table>
          </div>
        </div>
      </div>
