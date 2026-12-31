<?php
/**
 * Pestaña: Control de cortes, montos y pagos por barbero.
 */
?>
      <!-- PESTAÑA: CONTROL DE PAGOS -->
      <div id="tabPayroll" class="panel-box" style="display:none;">
        <div class="toolbar payroll-toolbar">
          <div class="payroll-periods" role="group" aria-label="Período">
            <button type="button" class="icon-btn active" data-pay-period="hoy">Hoy</button>
            <button type="button" class="icon-btn" data-pay-period="semana">Semana</button>
            <button type="button" class="icon-btn active" data-pay-period="mes">Este mes</button>
            <button type="button" class="icon-btn" data-pay-period="todo">Todo</button>
            <button type="button" class="icon-btn" data-pay-period="custom">Personalizado</button>
          </div>
          <div class="payroll-custom" id="payrollCustom" hidden>
            <label>Desde <input type="date" id="payFrom" /></label>
            <label>Hasta <input type="date" id="payTo" /></label>
          </div>
        </div>

        <div class="payroll-commission-bar">
          <label for="payCommissionGlobal">Comisión por defecto (%) <input type="number" id="payCommissionGlobal" min="0" max="100" step="1" value="50" /></label>
          <button type="button" class="icon-btn" id="paySaveCommission">Guardar comisión</button>
          <button type="button" class="icon-btn wa" id="payExportCsv"><?= bk_icon('chart', 14) ?> Exportar CSV</button>
          <span class="hint" style="margin:0;">Puedes ajustar el % por barbero en cada fila.</span>
        </div>

        <div class="kpi-grid payroll-kpis">
          <div class="kpi-card">
            <div class="kpi-icon"><?= bk_icon('scissors', 19) ?></div>
            <div class="kpi-body"><small>Cortes del período</small><strong id="payKpiCuts">0</strong><span class="kpi-meta" id="payKpiCutsMeta">Sin cancelaciones</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-icon"><?= bk_icon('wallet', 19) ?></div>
            <div class="kpi-body"><small>Monto total</small><strong id="payKpiGross" class="mono">$0</strong><span class="kpi-meta">Ingresos por cortes</span></div>
          </div>
          <div class="kpi-card kpi-gold">
            <div class="kpi-icon"><?= bk_icon('chart', 19) ?></div>
            <div class="kpi-body"><small>Total a pagar</small><strong id="payKpiDue" class="mono">$0</strong><span class="kpi-meta">Según comisiones</span></div>
          </div>
          <div class="kpi-card kpi-ok">
            <div class="kpi-icon"><?= bk_icon('check', 19) ?></div>
            <div class="kpi-body"><small>Ya pagado</small><strong id="payKpiPaid" class="mono">$0</strong><span class="kpi-meta" id="payKpiPaidMeta">0 pagos registrados</span></div>
          </div>
        </div>

        <h3 class="payroll-section-title">Resumen por barbero</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Barbero</th>
                <th>Cortes</th>
                <th>Monto de cortes</th>
                <th>Comisión</th>
                <th>A pagar</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="payrollTableBody"></tbody>
          </table>
        </div>

        <div id="payrollDetail" class="payroll-detail" hidden></div>

        <h3 class="payroll-section-title">Historial de pagos registrados</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha de pago</th>
                <th>Barbero</th>
                <th>Período</th>
                <th>Cortes</th>
                <th>Monto</th>
                <th>Nota</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="payrollPaymentsBody"></tbody>
          </table>
        </div>

        <div class="payroll-team-head">
          <h3 class="payroll-section-title" style="margin:0;">Equipo de barberos</h3>
          <button type="button" class="btn btn-gold btn-sm" id="barberAddBtn"><?= bk_icon('plus', 15) ?> Añadir barbero</button>
        </div>

        <form id="barberForm" class="barber-form" hidden>
          <input type="hidden" id="barberId" />
          <div class="barber-form-grid">
            <label>Nombre <input type="text" id="barberName" required placeholder="Ej. Josue Escobar" /></label>
            <label>Rol <input type="text" id="barberRole" placeholder="Master Barber & Director" /></label>
            <label>Experiencia <input type="text" id="barberExperience" placeholder="9 años de trayectoria" /></label>
            <label>Calificación <input type="text" id="barberRating" placeholder="4.9" /></label>
            <label>Reseñas <input type="number" id="barberReviews" min="0" step="1" placeholder="312" /></label>
            <label>Especialidades (separadas por coma) <input type="text" id="barberSpecs" placeholder="Degradados, Corte Clásico, Barba" /></label>
            <label class="barber-form-file">Foto del barbero
              <input type="file" id="barberImageFile" accept="image/*" />
              <small>Se comprime automáticamente a WebP (máx. 400×500).</small>
            </label>
            <label>O URL de imagen <input type="text" id="barberImageUrl" placeholder="images/josue-escobar.webp" /></label>
          </div>
          <div class="barber-form-actions">
            <button type="submit" class="btn btn-gold btn-sm">Guardar barbero</button>
            <button type="button" class="icon-btn" id="barberCancelBtn">Cancelar</button>
          </div>
        </form>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Barbero</th>
                <th>Rol y especialidades</th>
                <th>Calificación</th>
                <th>Foto</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="barbersTableBody"></tbody>
          </table>
        </div>
      </div>
