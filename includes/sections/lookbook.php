<?php
/**
 * Lookbook: marquesina doble de imágenes con los trabajos, maestros y el estudio.
 * Cada fila duplica su grupo (aria-hidden) para un bucle continuo sin cortes.
 */
$lookbookRowA = [
    ['image' => 'images/service-fade.webp',  'tag' => 'Degradado',     'title' => 'Degradados',        'alt' => 'Degradado clásico con máquina y navaja en BarberKing'],
    ['image' => 'images/service-color.webp', 'tag' => 'Platinado',     'title' => 'Platinados',        'alt' => 'Cabello platinado en BarberKing'],
    ['image' => 'images/barber-1.webp',      'tag' => 'Corte Clásico', 'title' => 'Corte Clásico',     'alt' => 'Maestro barbero con tijera para corte clásico'],
    ['image' => 'images/barber-2.webp',      'tag' => 'Color',         'title' => 'Colorimetría',      'alt' => 'Especialista en colorimetría de BarberKing'],
];
$lookbookRowB = [
    ['image' => 'images/service-vip.webp',   'tag' => 'Diseño',    'title' => 'Degradado con Diseño',         'alt' => 'Degradado con diseño geométrico y tribal en BarberKing'],
    ['image' => 'images/service-beard.webp', 'tag' => 'Barba',     'title' => 'Barba',                        'alt' => 'Perfilado de barba a navaja en BarberKing'],
    ['image' => 'images/barber-1.webp',      'tag' => 'Maestro',   'title' => 'Mateo Vega · Director',        'alt' => 'Mateo Vega, Master Barber y director de BarberKing'],
    ['image' => 'images/barber-2.webp',      'tag' => 'Maestra',   'title' => 'Valeria Kruz · Color',         'alt' => 'Valeria Kruz, especialista en colorimetría y platinados'],
];
$lookbookRows = [false => $lookbookRowA, true => $lookbookRowB];
?>
  <!-- ═══ LOOKBOOK ═══ -->
  <section class="section lookbook-section" id="galeria">
    <div class="container">
      <div class="section-head reveal">
        <div>
          <div class="kicker">Lookbook</div>
          <h2 class="display-h2">El estilo se <em>ve</em></h2>
        </div>
        <p class="section-copy">
          Una muestra de lo que pasa en el sillón: degradados, corte clásico, platinados,
          colorimetría, diseños y barba.
        </p>
      </div>
    </div>

    <div class="lookbook reveal" aria-label="Galería visual BarberKing">
      <?php foreach ($lookbookRows as $reverse => $cards): ?>
      <div class="lookbook-row<?= $reverse ? ' reverse' : '' ?>">
        <div class="lookbook-track">
          <?php for ($group = 0; $group < 2; $group++): ?>
          <div class="lookbook-group"<?= $group === 1 ? ' aria-hidden="true"' : '' ?>>
            <?php foreach ($cards as $card): ?>
            <figure class="lookbook-card">
              <img src="<?= h($card['image']) ?>" alt="<?= $group === 1 ? '' : h($card['alt']) ?>" width="1024" height="1024" loading="lazy" decoding="async" />
              <figcaption class="lookbook-cap"><span><?= h($card['tag']) ?></span><strong><?= h($card['title']) ?></strong></figcaption>
            </figure>
            <?php endforeach; ?>
          </div>
          <?php endfor; ?>
        </div>
      </div>
      <?php endforeach; ?>
    </div>
  </section>
