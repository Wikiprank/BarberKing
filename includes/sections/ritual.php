<?php
/**
 * El Ritual: recorrido narrativo en 4 pasos con visual sticky que cambia
 * según el paso activo (IntersectionObserver en assets/js/app.js).
 */
$ritualSteps = [
    [
        'kicker' => 'Paso 01 · 30 segundos',
        'title'  => 'Reserva <em>inteligente</em>',
        'text'   => 'Elige servicio, maestro, fecha y hora desde tu teléfono. El sistema consulta la agenda real y bloquea el tiempo exacto que necesita tu servicio, sin llamadas ni idas y vueltas.',
        'points' => ['Sin llamadas', 'Confirmación inmediata', 'Pase VIP con QR'],
        'label'  => 'Reserva',
        'image'  => 'images/service-fade.webp',
        'alt'    => 'Degradado de precisión BarberKing',
        'cta'    => false,
    ],
    [
        'kicker' => 'Paso 02 · Llegada',
        'title'  => 'Llegas y <em>ya te esperan</em>',
        'text'   => 'Sin filas ni salas de espera: tu maestro tiene tu ficha, tu hora y tu estilo listos. Llegas, te recibimos con una bebida de cortesía y empieza tu sesión.',
        'points' => ['Cero esperas', 'Ficha personal', 'Atención 1 a 1'],
        'label'  => 'Llegada',
        'image'  => 'images/hero-barbershop.webp',
        'alt'    => 'Estudio BarberKing listo para recibirte',
        'cta'    => false,
    ],
    [
        'kicker' => 'Paso 03 · En el sillón',
        'title'  => 'Precisión, técnica y <em>estilo</em>',
        'text'   => 'Analizamos tu tipo de cabello, tu rostro y tu estilo antes de empezar. Degradados a máquina y navaja, corte clásico, platinados, colorimetría, diseños y barba con simetría limpia.',
        'points' => ['Degradados y corte clásico', 'Platinados y colorimetría', 'Diseños y barba'],
        'label'  => 'Tu servicio',
        'image'  => 'images/service-color.webp',
        'alt'    => 'Platinados y colorimetría en BarberKing',
        'cta'    => false,
    ],
    [
        'kicker' => 'Paso 04 · Salida',
        'title'  => 'Sales con tu <em>mejor versión</em>',
        'text'   => 'Recibes tu pase VIP con código QR, tu cita lista para el calendario y un recordatorio automático cuando toca tu próximo corte. Sin llamar, sin preocuparte.',
        'points' => ['Pase VIP digital', 'Google Calendar / .ics', 'Recordatorio automático'],
        'label'  => 'Tu mejor versión',
        'image'  => 'images/josue-escobar.webp',
        'alt'    => 'Josue Escobar, Master Barber y Director de BarberKing',
        'cta'    => true,
    ],
];
?>
  <!-- ═══ EL RITUAL (SCROLL NARRATIVO) ═══ -->
  <section class="ritual-section" id="ritual">
    <div class="container">
      <div class="section-head reveal">
        <div>
          <div class="kicker">Paso a paso BarberKing</div>
          <h2 class="display-h2">Cuatro pasos hacia <em>tu mejor versión</em></h2>
        </div>
        <p class="section-copy">
          Reservar es solo el comienzo. Así se vive una cita en BarberKing, desde el primer clic hasta el
          recordatorio de tu próximo corte.
        </p>
      </div>

      <div class="ritual-layout" data-ritual>
        <div class="ritual-visual" aria-hidden="true">
          <div class="ritual-frame">
            <?php foreach ($ritualSteps as $i => $step): ?>
            <img src="<?= h($step['image']) ?>" alt="" width="1024" height="1024"<?= $i === 0 ? ' class="is-active"' : '' ?> data-ritual-img="<?= $i ?>" loading="lazy" decoding="async" />
            <?php endforeach; ?>
            <div class="ritual-progress">
              <?php foreach ($ritualSteps as $i => $step): ?>
              <i<?= $i === 0 ? ' class="is-done"' : '' ?> data-ritual-seg></i>
              <?php endforeach; ?>
            </div>
            <div class="ritual-badge">
              <span class="ritual-badge-num" id="ritualNum">01</span>
              <span class="ritual-badge-label" id="ritualLabel">Reserva</span>
            </div>
          </div>
        </div>

        <ol class="ritual-steps">
          <?php foreach ($ritualSteps as $i => $step): ?>
          <li class="ritual-step<?= $i === 0 ? ' is-active' : '' ?>" data-ritual-step="<?= $i ?>" data-ritual-label="<?= h($step['label']) ?>">
            <span class="ritual-step-kicker"><?= h($step['kicker']) ?></span>
            <h3><?= $step['title'] ?></h3>
            <p><?= h($step['text']) ?></p>
            <ul class="ritual-points">
              <?php foreach ($step['points'] as $point): ?>
              <li><?= h($point) ?></li>
              <?php endforeach; ?>
            </ul>
            <?php if ($step['cta']): ?>
            <a href="agendar.php" class="btn btn-gold">
              Reservar mi cita
              <?= bk_icon('arrow-right', 16) ?>
            </a>
            <?php endif; ?>
          </li>
          <?php endforeach; ?>
        </ol>
      </div>
    </div>
  </section>
