<?php
/**
 * Pestaña: Recordatorios automáticos (cita a la hora y próximo corte).
 */
?>
      <!-- PESTAÑA: RECORDATORIOS -->
      <div id="tabReminders" class="panel-box" style="display:none;">
        <div class="toolbar">
          <p class="hint" id="reminderInfo" style="margin:0;max-width:760px;">Cargando recordatorios…</p>
          <div class="dash-actions">
            <button type="button" class="btn btn-glass btn-sm" id="runRemindersBtn"><?= bk_icon('refresh', 14) ?> Procesar ahora</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cuándo</th>
                <th>Cliente</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Detalle</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="remindersTableBody"></tbody>
          </table>
        </div>

        <div class="custom-rem-block">
          <h3 class="payroll-section-title">Recordatorios por cliente (plazo personalizado)</h3>
          <p class="hint" style="margin:0 0 0.8rem;">Programa un aviso individual: 1 semana para un cliente, 2 semanas para otro, 3 semanas para otro o una fecha exacta. Se envía por WhatsApp (WAHA), igual que la agenda.</p>
          <form id="customReminderForm" class="barber-form" style="margin-top:0;">
            <div class="barber-form-grid">
              <label>Nombre del cliente <input type="text" id="crName" required placeholder="Ej. Juan Pérez" /></label>
              <label>WhatsApp (solo dígitos con código de país) <input type="tel" id="crPhone" required placeholder="18095551234" /></label>
              <label>Plazo rápido
                <span class="cr-presets">
                  <button type="button" class="icon-btn" data-cr-weeks="1">1 semana</button>
                  <button type="button" class="icon-btn" data-cr-weeks="2">2 semanas</button>
                  <button type="button" class="icon-btn" data-cr-weeks="3">3 semanas</button>
                  <button type="button" class="icon-btn" data-cr-weeks="4">1 mes</button>
                </span>
              </label>
              <label>O días personalizados <input type="number" id="crDays" min="0" max="365" placeholder="Ej. 14" /></label>
              <label>O fecha y hora exacta (hora del local) <input type="datetime-local" id="crDate" /></label>
              <label class="cr-full">Mensaje (opcional) <textarea id="crMessage" rows="2" placeholder="Si lo dejas vacío se genera un recordatorio de corte automáticamente."></textarea></label>
            </div>
            <div class="barber-form-actions">
              <button type="submit" class="btn btn-gold btn-sm"><?= bk_icon('bell', 15) ?> Programar recordatorio</button>
              <span class="hint" id="crPreview" style="margin:0;">Elige un plazo o una fecha para ver cuándo se enviará.</span>
            </div>
          </form>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Se envía (hora local)</th>
                  <th>Mensaje</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody id="customRemindersBody"></tbody>
            </table>
          </div>
        </div>
      </div>
