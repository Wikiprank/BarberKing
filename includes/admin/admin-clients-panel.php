<?php
/**
 * Pestaña: Clientes (CRM) alimentado automáticamente por las reservas.
 */
?>
      <!-- PESTAÑA: CLIENTES -->
      <div id="tabClients" class="panel-box" style="display:none;">
        <div class="toolbar">
          <div class="search-box">
            <input type="search" id="clientSearchInput" placeholder="Buscar cliente por nombre, teléfono o correo…" aria-label="Buscar clientes" />
          </div>
          <button type="button" class="icon-btn" id="clientsReloadBtn">Actualizar</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Visitas</th>
                <th>Gastado</th>
                <th>Última visita</th>
                <th>Notas</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="clientsTableBody"></tbody>
          </table>
        </div>

        <div id="clientDetail" class="payroll-detail" hidden></div>

        <form id="clientForm" class="barber-form" hidden>
          <input type="hidden" id="clientId" />
          <div class="barber-form-grid">
            <label>Nombre <input type="text" id="clientName" maxlength="120" /></label>
            <label>Correo <input type="email" id="clientEmail" maxlength="160" /></label>
            <label>Cumpleaños <input type="date" id="clientBirthday" /></label>
            <label class="cr-full">Notas del cliente <textarea id="clientNotes" rows="3" maxlength="1500" placeholder="Preferencias de corte, alergias, productos favoritos…"></textarea></label>
          </div>
          <div class="barber-form-actions">
            <button type="submit" class="btn btn-gold btn-sm">Guardar cliente</button>
            <button type="button" class="icon-btn" id="clientCancelBtn">Cancelar</button>
          </div>
        </form>
      </div>
