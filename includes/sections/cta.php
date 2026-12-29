<?php
/**
 * Banda CTA final: reservar cita o escribir por WhatsApp.
 */
$brandName  = $bkConfig['brandName'] ?? 'BarberKing';
$bkWaDigits = bk_digits($bkConfig['ownerWhatsapp'] ?? '18095550199');
$bkWaUrl    = 'https://wa.me/' . $bkWaDigits . '?text=' . rawurlencode('Hola ' . $brandName . ' 👋 Quiero información sobre sus servicios y disponibilidad.');
?>
  <!-- ═══ CTA FINAL ═══ -->
  <section class="section section-tight-top" id="reservar">
    <div class="container">
      <div class="cta-band reveal">
        <div>
          <div class="kicker">Reserva tu turno</div>
          <h2 class="display-h2">Tu mejor versión empieza con <em>una cita</em></h2>
          <p>Elige servicio, maestro y horario en menos de un minuto. Te confirmamos por WhatsApp y correo al instante.</p>
        </div>
        <div class="cta-band-actions">
          <a href="agendar.php" class="btn btn-gold">
            <?= bk_icon('calendar', 17) ?>
            Reservar cita ahora
          </a>
          <a href="<?= h($bkWaUrl) ?>" id="ctaWaBtn" target="_blank" rel="noopener" class="btn btn-glass">
            <?= bk_icon('whatsapp', 16) ?>
            Escribir por WhatsApp
          </a>
        </div>
      </div>
    </div>
  </section>
