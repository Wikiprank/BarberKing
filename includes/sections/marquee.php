<?php
/**
 * Cinta editorial (marquee) con los diferenciales de BarberKing.
 * Decorativa: se oculta a lectores de pantalla porque repite información del hero.
 */
$marqueeItems = [
    'Reserva en línea 24/7',
    'Pase VIP con QR',
    'Confirmación por WhatsApp',
    'Maestros de precisión',
    'Sin filas ni esperas',
    'Recordatorios automáticos',
];
?>
  <!-- ═══ CINTA EDITORIAL ═══ -->
  <div class="marquee" aria-hidden="true">
    <div class="marquee-track">
      <?php for ($group = 0; $group < 2; $group++): ?>
      <div class="marquee-group">
        <?php foreach ($marqueeItems as $item): ?>
        <span class="marquee-item"><em><?= h($item) ?></em><span class="marquee-dot"></span></span>
        <?php endforeach; ?>
      </div>
      <?php endfor; ?>
    </div>
  </div>
