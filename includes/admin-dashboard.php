<?php
/**
 * Dashboard del Panel del Dueño (KPIs, tabla de citas y ajustes)
 */
?>
    <!-- DASHBOARD -->
    <section id="dashboardScreen" style="display:none;">
      <div class="section-head" style="margin-bottom:2.2rem;">
        <div>
          <div class="kicker">Centro de Control</div>
          <h1 class="display-h2" style="font-size:2.5rem;">Agenda <em>BarberKing</em></h1>
        </div>
        <div style="display:flex; gap:0.7rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-glass btn-sm" id="refreshBtn">Actualizar</button>
          <button type="button" class="btn btn-gold btn-sm" id="testNotifBtn">Probar alertas</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><small>Total Citas</small><strong id="kpiTotal">0</strong></div>
        <div class="kpi-card"><small>Confirmadas</small><strong class="gold" id="kpiConfirmed">0</strong></div>
        <div class="kpi-card"><small>Completadas</small><strong class="ok" id="kpiCompleted">0</strong></div>
        <div class="kpi-card"><small>Ingresos Est.</small><strong class="gold" id="kpiRevenue">$0</strong></div>
      </div>

      <div class="tabs-bar">
        <button type="button" class="tab-btn active" data-tab="bookings">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          Citas agendadas
        </button>
        <button type="button" class="tab-btn" data-tab="settings">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09c-.658.003-1.246.396-1.51 1z"/></svg>
          WhatsApp, correo y ajustes
        </button>
      </div>

      <!-- TAB: BOOKINGS -->
      <div id="tabBookings" class="panel-box">
        <div class="toolbar">
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
            <button type="button" class="tab-btn active" data-filter="todas">Todas</button>
            <button type="button" class="tab-btn" data-filter="confirmada">Confirmadas</button>
            <button type="button" class="tab-btn" data-filter="completada">Completadas</button>
            <button type="button" class="tab-btn" data-filter="cancelada">Canceladas</button>
          </div>
          <input type="search" id="searchInput" placeholder="Buscar por nombre, código o teléfono…" />
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código / Fecha</th>
                <th>Cliente</th>
                <th>Servicio / Maestro</th>
                <th>Estado</th>
                <th>Notificaciones</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="bookingsTableBody"></tbody>
          </table>
        </div>
      </div>

      <!-- TAB: SETTINGS -->
      <div id="tabSettings" class="panel-box" style="display:none;">
        <form id="settingsForm">
          <div class="settings-grid">
            <div class="settings-card">
              <h3>Datos de BarberKing &amp; Dueño</h3>
              <p class="hint">A este WhatsApp y correo llegarán las alertas de cada nueva cita.</p>
              <div style="display:grid; gap:0.95rem;">
                <div class="field"><label>Nombre comercial</label><input type="text" id="setBrandName" /></div>
                <div class="field"><label>Dirección</label><input type="text" id="setAddress" /></div>
                <div class="field"><label>Nombre del dueño</label><input type="text" id="setOwnerName" /></div>
                <div class="field"><label>WhatsApp del dueño (solo dígitos con código de país)</label><input type="text" id="setOwnerWA" placeholder="18095550199" /></div>
                <div class="field"><label>Correo del dueño</label><input type="email" id="setOwnerEmail" placeholder="dueno@barberking.com" /></div>
              </div>
            </div>

            <div class="settings-card">
              <h3>Correo Automático (EmailJS)</h3>
              <p class="hint">Gratis hasta 200 correos/mes en emailjs.com. Envía al dueño y al cliente sin servidor.</p>
              <div style="display:grid; gap:0.95rem;">
                <label class="check-row"><input type="checkbox" id="setEjEnabled" /> Activar envío automático con EmailJS</label>
                <div class="field"><label>Public Key</label><input type="text" id="setEjPublic" placeholder="Tu Public Key" /></div>
                <div class="field"><label>Service ID</label><input type="text" id="setEjService" placeholder="service_xxxxxxx" /></div>
                <div class="field"><label>Template ID (Cliente)</label><input type="text" id="setEjClientTpl" placeholder="template_cliente" /></div>
                <div class="field"><label>Template ID (Dueño)</label><input type="text" id="setEjOwnerTpl" placeholder="template_dueno" /></div>
              </div>
            </div>

            <div class="settings-card">
              <h3>Webhook WhatsApp (Make / n8n / Zapier)</h3>
              <p class="hint">Opcional para automatizar WhatsApp desde el navegador sin montar servidor.</p>
              <div style="display:grid; gap:0.95rem;">
                <label class="check-row"><input type="checkbox" id="setWaHookEnabled" /> Activar webhook automático</label>
                <div class="field"><label>URL del webhook</label><input type="url" id="setWaHookUrl" placeholder="https://hook.us1.make.com/..." /></div>
              </div>
            </div>

            <div class="settings-card">
              <h3>Cloudflare D1 / Backend Remoto</h3>
              <p class="hint">Estado actual de D1 en PHP: <strong><?= !empty($bkConfig['d1Configured']) ? 'Conectado (.env)' : 'Pendiente (configura .env)' ?></strong>. O pega la URL de tu Worker de Cloudflare o servidor Node.js.</p>
              <div style="display:grid; gap:0.95rem;">
                <div class="field"><label>URL del backend / Cloudflare Worker</label><input type="url" id="setBackendUrl" placeholder="https://barberking-api.tu-subdominio.workers.dev" /></div>
                <p style="font-size:0.79rem; color:var(--text-2); line-height:1.55;">
                  Revisa <code>d1/README-D1.md</code> para crear tu base de datos D1 y conectarla a PHP o a Cloudflare Workers.
                </p>
              </div>
            </div>
          </div>

          <div style="margin-top:1.5rem; display:flex; justify-content:flex-end;">
            <button type="submit" class="btn btn-gold">Guardar configuración</button>
          </div>
        </form>
      </div>
    </section>
