<?php
/**
 * Pie de página limpio y compacto.
 * Los scripts se cargan después con includes/foot.php.
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$isBarberKing = strcasecmp($brandName, 'BarberKing') === 0;
$brandHtml = $isBarberKing
    ? 'BARBER<span class="king-accent">KING</span>'
    : h(strtoupper($brandName));
$adminHref = 'admin.php';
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
          <p id="footerAddress" class="footer-muted"><?= h($bkConfig['address'] ?? 'Urbanización La Carucieña, Av. 2, Sector 2, esquina Calle 7') ?></p>
        </div>

        <div>
          <h4>Navegación</h4>
          <ul>
            <li><a href="index.php#servicios">Servicios y precios</a></li>
            <li><a href="index.php#estilo">Asesor de estilo BK</a></li>
            <li><a href="index.php#experiencia">La experiencia BarberKing</a></li>
            <li><a href="index.php#ritual">Paso a paso de tu cita</a></li>
            <li><a href="index.php#galeria">Lookbook</a></li>
            <li><a href="index.php#barberos">Nuestros maestros</a></li>
            <li><a href="index.php#ubicacion">Visítanos y horarios</a></li>
            <li><a href="index.php#faq">Preguntas frecuentes</a></li>
            <li><a href="agendar.php">Agendar cita</a></li>
            <li><a href="<?= h($adminHref) ?>">Panel Admin</a></li>
          </ul>
        </div>

        <div>
          <h4>Contacto</h4>
          <ul class="footer-contact">
            <li><?= bk_icon('clock', 15) ?> <span id="footerHours"><?= h($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10:00 AM – 9:00 PM') ?></span></li>
            <li><?= bk_icon('whatsapp', 15) ?> <span id="footerPhone">WhatsApp: <?= h($bkConfig['ownerPhone'] ?? '+1 (809) 555-0199') ?></span></li>
            <li><?= bk_icon('mail', 15) ?> <span id="footerEmail"><?= h($bkConfig['ownerEmail'] ?? 'dueno@barberking.com') ?></span></li>
            <li><?= bk_icon('pin', 15) ?> <span id="footerCity"><?= h($bkConfig['city'] ?? 'Barquisimeto') ?></span></li>
          </ul>
        </div>
      </div>

      <div class="footer-mega" aria-hidden="true">
        <span class="footer-mega-text">BARBER<span>KING</span></span>
      </div>

      <div class="footer-bottom">
        <span>© <span id="yearNow"><?= date('Y') ?></span> <span id="footerBrandName"><?= h($brandName) ?></span>. Todos los derechos reservados.</span>
        <span class="photo-credit">Foto corte clásico: <a href="https://commons.wikimedia.org/wiki/File:Iranian_barber.jpg" target="_blank" rel="noopener noreferrer">Qming</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></span>
        <a href="agendar.php" class="footer-bottom-cta">Agendar cita →</a>
      </div>
    </div>
  </footer>
