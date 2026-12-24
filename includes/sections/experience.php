<?php
/**
 * Sección La Experiencia & Notificaciones 4×.
 */
$channels = [
    ['icon' => 'whatsapp', 'tone' => 'wa', 'title' => 'WhatsApp al Dueño', 'copy' => 'Alerta inmediata con nombre, servicio, horario y contacto directo del cliente.'],
    ['icon' => 'phone', 'tone' => 'wa', 'title' => 'WhatsApp al Cliente', 'copy' => 'Pase digital con código único, barbero asignado, fecha, hora y ubicación.'],
    ['icon' => 'mail', 'tone' => 'gold', 'title' => 'Correo al Dueño', 'copy' => 'Notificación elegante en HTML con el resumen completo de la reserva agendada.'],
    ['icon' => 'shield', 'tone' => 'gold', 'title' => 'Correo al Cliente', 'copy' => 'Confirmación oficial con recordatorio, dirección y opción de añadir al calendario.'],
];
?>
  <!-- ═══ LA EXPERIENCIA & NOTIFICACIONES 4× ═══ -->
  <section class="section section-tight-top" id="experiencia">
    <div class="container">
      <div class="bento-grid reveal">
        <article class="bento-tile spot-card">
          <img src="images/tools-editorial.webp" alt="Herramientas de titanio y oro cepillado en BarberKing" width="1344" height="756" loading="lazy" decoding="async" />
          <div class="bento-text">
            <div class="kicker">Estándar BarberKing</div>
            <h3>Ingeniería silenciosa, resultados <em>reales.</em></h3>
            <p>Cuchillas japonesas, toallas aromáticas a vapor y diagnóstico facial antes de cada corte. Puntualidad absoluta desde tu reserva.</p>
          </div>
        </article>

        <article class="bento-tile spot-card">
          <img src="images/service-vip.webp" alt="Experiencia VIP con terapia de luz en BarberKing" width="1152" height="864" loading="lazy" decoding="async" />
          <div class="bento-text">
            <div class="kicker">Ritual Signature</div>
            <h3>Tu pausa <em>futurista.</em></h3>
            <p>Fototerapia calmante, vapor purificante y un ambiente acústico pensado para desconectar del ruido exterior.</p>
          </div>
        </article>
      </div>

      <div class="alerts-bento reveal">
        <?php foreach ($channels as $ch): ?>
        <div class="alert-tile spot-card">
          <div class="alert-icon <?= h($ch['tone']) ?>">
            <?= bk_icon($ch['icon'], 20) ?>
          </div>
          <strong><?= h($ch['title']) ?></strong>
          <span><?= h($ch['copy']) ?></span>
        </div>
        <?php endforeach; ?>
      </div>
    </div>
  </section>
