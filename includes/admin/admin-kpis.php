<?php
/**
 * Tarjetas KPI del Panel del Dueño.
 */
$kpis = [
    ['id' => 'kpiTotal',     'label' => 'Total citas',   'meta' => 'Histórico completo',  'tone' => 'neutral', 'icon' => 'list'],
    ['id' => 'kpiConfirmed', 'label' => 'Confirmadas',   'meta' => 'Próximas a atender',  'tone' => 'gold',    'icon' => 'calendar'],
    ['id' => 'kpiCompleted', 'label' => 'Completadas',   'meta' => 'Servicios realizados', 'tone' => 'ok',     'icon' => 'check'],
    ['id' => 'kpiRevenue',   'label' => 'Ingresos est.', 'meta' => 'Sin citas canceladas', 'tone' => 'gold',   'icon' => 'wallet'],
];
?>
      <div class="kpi-grid">
        <?php foreach ($kpis as $kpi): ?>
        <article class="kpi-card kpi-<?= h($kpi['tone']) ?>">
          <div class="kpi-icon"><?= bk_icon($kpi['icon'], 19) ?></div>
          <div class="kpi-body">
            <small><?= h($kpi['label']) ?></small>
            <strong id="<?= h($kpi['id']) ?>">0</strong>
            <span class="kpi-meta"><?= h($kpi['meta']) ?></span>
          </div>
        </article>
        <?php endforeach; ?>
      </div>
