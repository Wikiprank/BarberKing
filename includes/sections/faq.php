<?php
/**
 * Sección Preguntas Frecuentes (acordeón nativo <details>).
 * El contenido vive en includes/faq-data.php para compartirlo con el JSON-LD.
 */
$faqItems = $faqItems ?? require __DIR__ . '/../faq-data.php';
?>
  <!-- ═══ PREGUNTAS FRECUENTES ═══ -->
  <section class="section section-tight-top" id="faq">
    <div class="container">
      <div class="section-head center reveal">
        <div>
          <div class="kicker">Preguntas Frecuentes</div>
          <h2 class="display-h2">Resolvemos tus <em>dudas</em></h2>
        </div>
        <p class="section-copy section-copy-center">
          Todo lo que necesitas saber antes de tu cita. Si te queda alguna pregunta, escríbenos por WhatsApp.
        </p>
      </div>

      <div class="faq-list reveal">
        <?php foreach ($faqItems as $i => $item): ?>
        <details class="faq-item" name="faq"<?= $i === 0 ? ' open' : '' ?>>
          <summary>
            <span class="faq-q"><span class="faq-num"><?= str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT) ?></span> <?= h($item['q']) ?></span>
            <span class="faq-icon" aria-hidden="true"><?= bk_icon('plus', 14) ?></span>
          </summary>
          <p class="faq-a"><?= h($item['a']) ?></p>
        </details>
        <?php endforeach; ?>
      </div>
    </div>
  </section>
