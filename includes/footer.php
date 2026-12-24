<?php
/**
 * Pie de página editorial + wordmark gigante.
 * Los scripts se cargan después con includes/foot.php.
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$isBarberKing = strcasecmp($brandName, 'BarberKing') === 0;
$brandHtml = $isBarberKing
    ? 'BARBER<span class="king-accent">KING</span>'
    : h(strtoupper($brandName));
$adminHref = 'admin.php';
$homeHref = 'index.php';
?>
  <!-- ═══ FOOTER ═══ -->
  <footer class="footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand-col">
          <a href="#inicio" class="brand" aria-label="<?= h($brandName) ?> — inicio">
            <span class="brand-mark" aria-hidden="true"><?= bk_icon('crown', 18) ?></span>
            <span class="brand-text">
              <span id="footerBrand"><?= $brandHtml ?></span>
              <span class="brand-sub"><?= h(strtoupper($bkConfig['brandSubtitle'] ?? 'ESCOBAR')) ?></span>
            </span>
          </a>
          <p id="footerTagline"><?= h($bkConfig['tagline'] ?? 'Alta Barbería Futurista & Precisión Real') ?>.</p>
          <p id="footerAddress" class="footer-muted"><?= h($bkConfig['address'] ?? 'Av. Principal 402, Distrito Diseño, Nivel 2') ?></p>
          <a href="#agendar" class="btn btn-gold btn-sm footer-cta">
            <?= bk_icon('calendar', 15) ?> Reservar mi cita
          </a>
        </div>

        <div>
          <h4>Explorar</h4>
          <ul>
            <li><a href="#servicios">Servicios y precios</a></li>
            <li><a href="#experiencia">La experiencia</a></li>
            <li><a href="#barberos">Nuestros maestros</a></li>
            <li><a href="#faq">Preguntas frecuentes</a></li>
            <li><a href="<?= h($adminHref) ?>">Panel del dueño</a></li>
          </ul>
        </div>

        <div>
          <h4>Contacto</h4>
          <ul class="footer-contact">
            <li><?= bk_icon('clock', 15) ?> <span id="footerHours"><?= h($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10:00 AM – 9:00 PM') ?></span></li>
            <li><?= bk_icon('whatsapp', 15) ?> <span id="footerPhone">WhatsApp: <?= h($bkConfig['ownerPhone'] ?? '+1 (809) 555-0199') ?></span></li>
            <li><?= bk_icon('mail', 15) ?> <span id="footerEmail"><?= h($bkConfig['ownerEmail'] ?? 'dueno@barberking.com') ?></span></li>
            <li><?= bk_icon('pin', 15) ?> <span id="footerCity"><?= h($bkConfig['city'] ?? 'Distrito Diseño') ?></span></li>
          </ul>
        </div>
      </div>

      <div class="footer-wordmark" id="footerWordmark" aria-hidden="true"><?= h(strtoupper($brandName)) ?></div>

      <div class="footer-bottom">
        <span>© <span id="yearNow"><?= date('Y') ?></span> <span id="footerBrandName"><?= h($brandName) ?></span>. Todos los derechos reservados.</span>
        <span>Reservas con alerta dual · WhatsApp &amp; Correo<?= !empty($bkConfig['d1Configured']) ? ' · Cloudflare D1' : '' ?></span>
      </div>
    </div>
  </footer>
