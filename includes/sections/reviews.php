<?php
/**
 * Sección Reseñas de Clientes.
 */
$reviews = [
    ['name' => 'Andrés Salcedo', 'service' => 'Crown Fade', 'quote' => 'Puntualidad brutal. Reservé en 30 segundos, llegué y ya me estaban esperando con toalla caliente.'],
    ['name' => 'Diego Marcano', 'service' => 'Experiencia King', 'quote' => 'El nivel de detalle en el degradado y la barba es otro mundo. Te sientes en un estudio de lujo.'],
    ['name' => 'Luis F. Rivas', 'service' => 'Esculpido & Vapor', 'quote' => 'El pase VIP y los recordatorios hacen que nunca se me pase mi corte. La mejor barbería sin duda.'],
];
?>
  <!-- ═══ RESEÑAS ═══ -->
  <section class="section section-tight-top" id="resenas">
    <div class="container">
      <div class="section-head reveal">
        <div>
          <div class="kicker">Clientes Reales</div>
          <h2 class="display-h2">Lo que dicen de <em>nosotros</em></h2>
        </div>
        <p class="section-copy">Calificación promedio de 4.9 / 5.0 basada en más de 2.400 visitas.</p>
      </div>

      <div class="reviews-grid reveal">
        <?php foreach ($reviews as $rev): ?>
        <article class="review-card spot-card">
          <div>
            <div class="review-stars" aria-label="5 de 5 estrellas">★★★★★</div>
            <p class="review-quote" style="margin-top:0.75rem;">“<?= h($rev['quote']) ?>”</p>
          </div>
          <div class="review-author">
            <strong><?= h($rev['name']) ?></strong>
            <span><?= h($rev['service']) ?></span>
          </div>
        </article>
        <?php endforeach; ?>
      </div>
    </div>
  </section>
