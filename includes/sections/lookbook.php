<?php
/**
 * Lookbook: marquesina doble de imágenes con los trabajos, maestros y el estudio.
 * Cada fila duplica su grupo (aria-hidden) para un bucle continuo sin cortes.
 */
$lookbookRowA = [
    ['image' => 'images/service-fade.webp',  'tag' => 'Corte',     'title' => 'Crown Fade Signature',      'alt' => 'Degradado de precisión Crown Fade Signature'],
    ['image' => 'images/service-beard.webp', 'tag' => 'Barba',     'title' => 'Esculpido & Vapor Real',    'alt' => 'Ritual de barba con toalla caliente y vapor'],
    ['image' => 'images/service-vip.webp',   'tag' => 'VIP',       'title' => 'Experiencia BarberKing',    'alt' => 'Experiencia VIP BarberKing con masaje y cuidado de barba'],
    ['image' => 'images/service-color.webp', 'tag' => 'Editorial', 'title' => 'Platinado & Diseño',        'alt' => 'Diseño editorial con color platinado'],
];
$lookbookRowB = [
    ['image' => 'images/barber-1.webp',       'tag' => 'Maestro',   'title' => 'Mateo Vega · Director',           'alt' => 'Mateo Vega, Master Barber y director de BarberKing'],
    ['image' => 'images/barber-2.webp',       'tag' => 'Maestra',   'title' => 'Valeria Kruz · Color & Styling',  'alt' => 'Valeria Kruz, especialista en color y styling'],
    ['image' => 'images/hero-barbershop.webp','tag' => 'El estudio','title' => 'Obsidiana y oro',                'alt' => 'Interior del estudio BarberKing en negro obsidiana y oro'],
    ['image' => 'images/service-beard.webp',  'tag' => 'Ritual',    'title' => 'Toalla caliente & visagismo',     'alt' => 'Detalle de ritual de barba con vapor'],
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
          Una muestra de lo que pasa en el sillón: degradados milimétricos, rituales de barba, color
          editorial y el estudio donde todo sucede.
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
