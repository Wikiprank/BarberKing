<?php
/**
 * Sección La Experiencia: bento editorial + 4 diferenciales del servicio.
 */
$experienceAlerts = [
    [
        'icon'  => 'calendar',
        'title' => 'Reserva 24/7 en 30 segundos',
        'text'  => 'Elige servicio, maestro, fecha y hora sin llamadas ni esperas.',
        'class' => '',
    ],
    [
        'icon'  => 'whatsapp',
        'title' => 'Confirmación por WhatsApp',
        'text'  => 'Te enviamos tu código, fecha completa, maestro, total y notas al instante.',
        'class' => 'wa',
    ],
    [
        'icon'  => 'bell',
        'title' => 'Recordatorios automáticos',
        'text'  => 'Aviso antes de tu cita y un recordatorio para tu próximo corte.',
        'class' => '',
    ],
    [
        'icon'  => 'mail',
        'title' => 'Correo y calendario',
        'text'  => 'Confirmación en tu correo y tu cita lista para Google Calendar o .ics.',
        'class' => '',
    ],
];
?>
  <!-- ═══ LA EXPERIENCIA ═══ -->
  <section class="section section-tight-top" id="experiencia">
    <div class="container">
      <div class="section-head reveal">
        <div>
          <div class="kicker">La Experiencia</div>
          <h2 class="display-h2">Más que un corte,<br /><em>un ritual completo</em></h2>
        </div>
        <p class="section-copy">
          Cada visita está pensada para que solo te preocupes por disfrutar: agenda en línea, confirmación
          automática y un estudio diseñado hasta el último detalle.
        </p>
      </div>

      <div class="bento-grid reveal">
        <article class="bento-tile spot-card">
          <img src="images/hero-barbershop.webp" alt="Interior del estudio BarberKing con sillones de barbería" width="1344" height="756" loading="lazy" />
          <div class="bento-text">
            <h3>Un estudio hecho para <em>tu mejor versión</em></h3>
            <p>
              Toalla caliente, asesoría de visagismo y un ambiente pensado para que desconectes mientras
              nuestros maestros trabajan tu estilo con precisión milimétrica.
            </p>
          </div>
        </article>
        <article class="bento-tile spot-card">
          <img src="images/service-vip.webp" alt="Ritual VIP de BarberKing con toalla caliente y cuidado de barba" width="1024" height="1024" loading="lazy" />
          <div class="bento-text">
            <h3>Tu pase VIP con <em>código QR</em></h3>
            <p>
              Al reservar recibes un pase digital con tu código, fecha, maestro y total. Muéstralo en
              recepción y añade tu cita a Google Calendar o descárgala en .ics.
            </p>
          </div>
        </article>
      </div>

      <div class="alerts-bento reveal">
        <?php foreach ($experienceAlerts as $alert): ?>
        <article class="alert-tile">
          <div class="alert-icon<?= $alert['class'] !== '' ? ' ' . h($alert['class']) : '' ?>" aria-hidden="true"><?= bk_icon($alert['icon'], 19) ?></div>
          <strong><?= h($alert['title']) ?></strong>
          <span><?= h($alert['text']) ?></span>
        </article>
        <?php endforeach; ?>
      </div>
    </div>
  </section>
