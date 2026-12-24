<?php
/**
 * Pie de página + wordmark + toast global
 * Variable opcional: $footerScripts (string[])
 */
$footerScripts = $footerScripts ?? ['config.js', 'app.js'];
?>
  <!-- ═══ FOOTER ═══ -->
  <footer class="footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <a href="#inicio" class="brand" style="margin-bottom:1.1rem; display:inline-flex;">
            <span class="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M3 18h18"/><path d="M4 15l2-9 6 5 6-5 2 9H4z"/>
              </svg>
            </span>
            <span id="footerBrand">BARBER<span class="king-accent">KING</span></span>
          </a>
          <p id="footerTagline"><?= h($bkConfig['tagline'] ?? 'Alta Barbería Futurista & Precisión Real') ?>.</p>
          <p id="footerAddress" style="margin-top:0.4rem;"><?= h($bkConfig['address'] ?? 'Av. Principal 402, Distrito Diseño') ?></p>
        </div>

        <div>
          <h4>Navegación</h4>
          <ul>
            <li><a href="#servicios">Servicios y precios</a></li>
            <li><a href="#experiencia">La experiencia</a></li>
            <li><a href="#agendar">Agendar cita</a></li>
            <li><a href="admin.php">Panel del dueño</a></li>
          </ul>
        </div>

        <div>
          <h4>Contacto</h4>
          <p id="footerHours"><?= h($bkConfig['hoursLabel'] ?? 'Mar – Dom · 10:00 AM – 9:00 PM') ?></p>
          <p id="footerPhone">WhatsApp: <?= h($bkConfig['ownerPhone'] ?? '+1 (809) 555-0199') ?></p>
          <p id="footerEmail"><?= h($bkConfig['ownerEmail'] ?? 'dueno@barberking.com') ?></p>
        </div>
      </div>

      <div class="footer-wordmark" id="footerWordmark" aria-hidden="true">BARBERKING</div>

      <div class="footer-bottom">
        <span>© <span id="yearNow"><?= date('Y') ?></span> <?= h($bkConfig['brandName'] ?? 'BarberKing') ?>. Todos los derechos reservados.</span>
        <span>Reservas con alerta dual · WhatsApp &amp; Correo<?= !empty($bkConfig['d1Configured']) ? ' · Cloudflare D1' : '' ?></span>
      </div>
    </div>
  </footer>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <?php foreach ($footerScripts as $script): ?>
  <script src="<?= h($script) ?>"></script>
  <?php endforeach; ?>
</body>
</html>
