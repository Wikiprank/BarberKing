<?php
/**
 * Barra arquitectónica de métricas y confianza.
 */
$stats = [
    ['value' => '+2,400', 'label' => 'Clientes atendidos',       'icon' => 'users',    'count' => 2400, 'prefix' => '+', 'suffix' => '',    'display' => '+2,400'],
    ['value' => '4.9 ★',  'label' => 'Valoración promedio',      'icon' => 'star',     'count' => 4.9,  'prefix' => '',  'suffix' => ' ★',  'decimals' => 1, 'display' => '4.9 ★'],
    ['value' => '100%',   'label' => 'Puntualidad garantizada',  'icon' => 'shield',   'count' => 100,  'prefix' => '',  'suffix' => '%',   'display' => '100%'],
    ['value' => '6',      'label' => 'Especialidades de autor',  'icon' => 'scissors', 'count' => 6,    'prefix' => '',  'suffix' => '',    'display' => '6'],
];
?>
  <!-- ═══ MÉTRICAS DE CONFIANZA ═══ -->
  <section class="stats-band" aria-label="Cifras BarberKing">
    <div class="container">
      <div class="stats-grid reveal">
        <?php foreach ($stats as $stat): ?>
        <div class="stat-item">
          <span class="stat-icon" aria-hidden="true"><?= bk_icon($stat['icon'], 18) ?></span>
          <strong class="mono" data-count="<?= h((string) $stat['count']) ?>"
            data-prefix="<?= h($stat['prefix']) ?>"
            data-suffix="<?= h($stat['suffix']) ?>"
            data-display="<?= h($stat['display']) ?>"
            <?= isset($stat['decimals']) ? 'data-decimals="' . h((string) $stat['decimals']) . '"' : '' ?>><?= h($stat['value']) ?></strong>
          <span><?= h($stat['label']) ?></span>
        </div>
        <?php endforeach; ?>
      </div>
    </div>
  </section>
