<?php
/**
 * Panel del Dueño: cabecera, KPIs, pestañas y paneles.
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
?>
    <!-- DASHBOARD -->
    <section id="dashboardScreen" class="admin-dashboard" style="display:none;">
      <header class="dash-head">
        <div>
          <div class="kicker">Centro de control</div>
          <h1 class="display-h2">Agenda <em><?= h($brandName) ?></em></h1>
          <p class="dash-sub"><span id="dashToday">Resumen operativo de tu barbería</span> · <span id="dashSyncLabel">Sincronizando…</span></p>
        </div>
        <div class="dash-actions">
          <button type="button" class="btn btn-glass btn-sm" id="refreshBtn"><?= bk_icon('refresh', 15) ?> Actualizar</button>
          <button type="button" class="btn btn-gold btn-sm" id="testNotifBtn"><?= bk_icon('bell', 15) ?> Probar alertas</button>
        </div>
      </header>

      <?php require __DIR__ . '/admin-kpis.php'; ?>

      <div class="tabs-bar" role="tablist" aria-label="Secciones del panel">
        <button type="button" class="tab-btn active" data-tab="bookings" role="tab" aria-selected="true">
          <?= bk_icon('calendar', 15) ?>
          Citas agendadas
          <span class="tab-count" id="tabBookingsCount">0</span>
        </button>
        <button type="button" class="tab-btn" data-tab="agenda" role="tab" aria-selected="false">
          <?= bk_icon('calendar', 15) ?>
          Agenda semanal
        </button>
        <button type="button" class="tab-btn" data-tab="schedule" role="tab" aria-selected="false">
          <?= bk_icon('clock', 15) ?>
          Horarios
        </button>
        <button type="button" class="tab-btn" data-tab="clients" role="tab" aria-selected="false">
          <?= bk_icon('users', 15) ?>
          Clientes
          <span class="tab-count" id="tabClientsCount">0</span>
        </button>
        <button type="button" class="tab-btn" data-tab="payroll" role="tab" aria-selected="false">
          <?= bk_icon('wallet', 15) ?>
          Control de pagos
        </button>
        <button type="button" class="tab-btn" data-tab="settings" role="tab" aria-selected="false">
          <?= bk_icon('settings', 15) ?>
          WhatsApp, correo y ajustes
        </button>
        <button type="button" class="tab-btn" data-tab="reminders" role="tab" aria-selected="false">
          <?= bk_icon('bell', 15) ?>
          Recordatorios
          <span class="tab-count" id="tabRemindersCount">0</span>
        </button>
      </div>

      <?php require __DIR__ . '/admin-bookings-panel.php'; ?>
      <?php require __DIR__ . '/admin-agenda-panel.php'; ?>
      <?php require __DIR__ . '/admin-schedule-panel.php'; ?>
      <?php require __DIR__ . '/admin-clients-panel.php'; ?>
      <?php require __DIR__ . '/admin-reminders-panel.php'; ?>
      <?php require __DIR__ . '/admin-settings-panel.php'; ?>
    </section>
