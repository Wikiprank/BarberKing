<?php
/**
 * Sección Preguntas Frecuentes (acordeón nativo accesible).
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$faqItems = [
    [
        'q' => '¿Cómo confirmo mi cita en ' . $brandName . '?',
        'a' => 'Elige tu servicio, maestro, fecha y hora en el Booking Studio. Al confirmar recibirás tu pase digital con un código único y podrás guardar la cita en tu calendario en un clic.',
    ],
    [
        'q' => '¿Cómo llegan las alertas de WhatsApp y correo?',
        'a' => 'Al confirmar se preparan cuatro avisos: WhatsApp y correo para el dueño, y WhatsApp y correo para ti. Con Cloudflare D1/Worker o el servidor Node activo se envían en segundo plano; en modo navegador se abren los enlaces directos de WhatsApp y tu correo o EmailJS.',
    ],
    [
        'q' => '¿Puedo reprogramar o cancelar mi reserva?',
        'a' => 'Sí. Responde al WhatsApp de confirmación o escríbenos con tu código de reserva. Te recomendamos avisar con al menos 3 horas de anticipación para liberar el turno a otro cliente.',
    ],
    [
        'q' => '¿Qué incluye el pase VIP?',
        'a' => 'Código de reserva, QR de recepción, servicio y maestro asignados, duración, inversión estimada, dirección del salón y un archivo de calendario (.ics) para que no olvides tu cita.',
    ],
    [
        'q' => '¿Cuál es el horario y la ubicación del salón?',
        'a' => 'Atendemos ' . ($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10:00 AM – 9:00 PM') . ' en ' . ($bkConfig['address'] ?? 'Av. Principal 402, Distrito Diseño, Nivel 2') . '. El pago se realiza directamente en el salón al finalizar tu servicio.',
    ],
];
?>
  <!-- ═══ PREGUNTAS FRECUENTES ═══ -->
  <section class="section section-tight-top" id="faq">
    <div class="container">
      <div class="section-head center reveal">
        <div class="kicker">Antes de tu visita</div>
        <h2 class="display-h2">Preguntas <em>frecuentes</em></h2>
        <p class="section-copy section-copy-center">
          Todo lo que necesitas saber para reservar, llegar y disfrutar tu experiencia en <?= h($brandName) ?>.
        </p>
      </div>

      <div class="faq-list reveal">
        <?php foreach ($faqItems as $i => $item): ?>
        <details class="faq-item"<?= $i === 0 ? ' open' : '' ?>>
          <summary>
            <span class="faq-q">
              <span class="faq-num"><?= str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT) ?></span>
              <?= h($item['q']) ?>
            </span>
            <span class="faq-icon" aria-hidden="true"><?= bk_icon('plus', 16) ?></span>
          </summary>
          <div class="faq-a"><?= h($item['a']) ?></div>
        </details>
        <?php endforeach; ?>
      </div>
    </div>
  </section>
