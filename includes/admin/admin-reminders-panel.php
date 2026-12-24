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
      </div>
