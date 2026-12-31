<?php
/**
 * Lookbook: marquesina doble de imágenes con los trabajos, maestros y el estudio.
 * Cada fila duplica su grupo (aria-hidden) para un bucle continuo sin cortes.
 */
$lookbookRowA = [
    ['image' => 'images/service-fade.webp',  'tag' => 'Degradado',     'title' => 'Degradados',        'alt' => 'Degradado clásico con máquina y navaja en BarberKing'],
    ['image' => 'images/service-color.webp', 'tag' => 'Platinado',     'title' => 'Platinados',        'alt' => 'Cabello platinado en BarberKing'],
    ['image' => 'images/service-clasico.webp', 'tag' => 'Corte Clásico', 'title' => 'Corte Clásico',   'alt' => 'Barbero realizando un corte clásico con tijera y peine'],
    ['image' => 'images/barber-2.webp',      'tag' => 'Color',         'title' => 'Colorimetría',      'alt' => 'Aplicación de tinte y colorimetría profesional en BarberKing'],
];
$lookbookRowB = [
    ['image' => 'images/service-vip.webp',   'tag' => 'Diseño',    'title' => 'Degradado con Diseño',         'alt' => 'Degradado con diseño geométrico y tribal en BarberKing'],
    ['image' => 'images/service-beard.webp', 'tag' => 'Barba',     'title' => 'Barba',                        'alt' => 'Perfilado de barba a navaja en BarberKing'],
    ['image' => 'images/josue-escobar.webp', 'tag' => 'Maestro',   'title' => 'Josue Escobar · Director',     'alt' => 'Josue Escobar, Master Barber y director de BarberKing'],
    ['image' => 'images/barber-2.webp',      'tag' => 'Maestra',   'title' => 'Valeria Kruz · Color',         'alt' => 'Colorista aplicando tinte en el cabello en BarberKing'],
];
$lookbookRows = [false => $lookbookRowA, true => $lookbookRowB];
$realWork = [
    ['image' => 'images/1.webp', 'w' => 640, 'h' => 684, 'tag' => 'Degradado · Textura', 'title' => 'Degradado texturizado', 'alt' => 'Degradado bajo con textura natural, vista lateral'],
    ['image' => 'images/2.webp', 'w' => 640, 'h' => 897, 'tag' => 'Rizos · Degradado', 'title' => 'Rizos definidos', 'alt' => 'Corte rizado con degradado bajo y rizos definidos'],
    ['image' => 'images/3.webp', 'w' => 640, 'h' => 534, 'tag' => 'Degradado · Línea', 'title' => 'Degradado con línea', 'alt' => 'Degradado con línea de diseño sobre la sien'],
    ['image' => 'images/4.webp', 'w' => 640, 'h' => 710, 'tag' => 'Clásico · Barba', 'title' => 'Corte clásico y barba', 'alt' => 'Corte clásico peinado hacia atrás con barba perfilada'],
];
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

    <!-- Trabajos reales: fotografías de clientes -->
    <div class="container real-work reveal">
      <div class="real-work-head">
        <div class="kicker">Trabajos reales</div>
        <span class="real-work-hint"><?= bk_icon('eye', 15) ?> Toca una foto para ampliar</span>
      </div>
      <div class="real-work-grid">
        <?php foreach ($realWork as $item): ?>
        <button type="button" class="real-work-item" data-lightbox
          data-full="<?= h($item['image']) ?>"
          data-title="<?= h($item['title']) ?>"
          data-caption="<?= h($item['tag']) ?>"
          data-alt="<?= h($item['alt']) ?>"
          aria-label="Ampliar: <?= h($item['title']) ?>">
          <img src="<?= h($item['image']) ?>" alt="<?= h($item['alt']) ?>" width="<?= (int) $item['w'] ?>" height="<?= (int) $item['h'] ?>" loading="lazy" decoding="async" />
          <span class="real-work-cap"><small><?= h($item['tag']) ?></small><strong><?= h($item['title']) ?></strong></span>
        </button>
        <?php endforeach; ?>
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
