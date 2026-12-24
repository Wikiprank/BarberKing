<?php
/**
 * Cinta editorial en movimiento (marquee) con los sellos de la casa.
 */
$items = [
    'Corte de autor',
    'Visagismo',
    'Ritual de barba',
    'Fototerapia',
    'Color editorial',
    'Atención VIP',
];
?>
  <!-- ═══ CINTA EDITORIAL ═══ -->
  <section class="marquee" aria-hidden="true">
    <div class="marquee-track">
      <?php for ($pass = 0; $pass < 2; $pass++): ?>
      <div class="marquee-group">
        <?php foreach ($items as $item): ?>
          <span class="marquee-item"><em><?= h($item) ?></em><i class="marquee-dot"></i></span>
        <?php endforeach; ?>
      </div>
      <?php endfor; ?>
    </div>
  </section>
