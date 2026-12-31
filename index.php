<?php
/**
 * ============================================================
 *  BARBERKING — PORTADA MODULAR EN PHP
 * ============================================================
 *  Cada sección vive en includes/sections/*.php y cada paso del
 *  reservador en includes/booking/*.php. Este archivo solo orquesta.
 */
declare(strict_types=1);

require __DIR__ . '/includes/bootstrap.php';

$pageTitle = ($bkConfig['brandName'] ?? 'BarberKing') . ' — Alta Barbería Futurista & Reservas';
$pageDescription = ($bkConfig['brandName'] ?? 'BarberKing') . ' ' . ($bkConfig['brandSubtitle'] ?? 'Escobar') . ': degradados clásicos y con tribales, cortes clásicos, matizados y colorimetría, con reserva online instantánea y confirmación por WhatsApp y correo. Sin filas ni esperas.';
$isAdmin = false;
$footerScripts = [
    'assets/js/config.js',
    'assets/js/app/core.js',
    'assets/js/app/booking.js',
    'assets/js/app/showcase.js',
    'assets/js/app/experience.js',
    'assets/js/app.js',
];
$faqItems = require __DIR__ . '/includes/faq-data.php';

// Datos estructurados para buscadores (JSON-LD)
$schema = [
    '@context'        => 'https://schema.org',
    '@type'           => 'HairSalon',
    'name'            => $bkConfig['brandName'] ?? 'BarberKing',
    'description'     => $bkConfig['tagline'] ?? 'Alta Barbería Futurista & Precisión Real',
    'image'           => 'images/hero-barbershop.webp',
    'telephone'       => $bkConfig['ownerPhone'] ?? '',
    'email'           => $bkConfig['ownerEmail'] ?? '',
    'priceRange'      => '$$',
    'address'         => [
        '@type'           => 'PostalAddress',
        'streetAddress'   => $bkConfig['address'] ?? '',
        'addressLocality' => $bkConfig['city'] ?? '',
    ],
    'openingHours'    => 'Tu-Su 10:00-21:00',
    'aggregateRating' => [
        '@type'       => 'AggregateRating',
        'ratingValue' => '4.9',
        'reviewCount' => '2400',
    ],
    'geo' => [
        '@type'     => 'GeoCoordinates',
        'latitude'  => (float) ($bkConfig['mapLat'] ?? 10.033776),
        'longitude' => (float) ($bkConfig['mapLng'] ?? -69.360216),
    ],
    'hasMap' => 'https://www.google.com/maps/search/?api=1&query='
        . rawurlencode(($bkConfig['mapLat'] ?? '10.033776') . ',' . ($bkConfig['mapLng'] ?? '-69.360216')),
];
$faqSchema = [
    '@context'   => 'https://schema.org',
    '@type'      => 'FAQPage',
    'mainEntity' => array_map(
        static fn (array $item): array => [
            '@type'          => 'Question',
            'name'           => $item['q'],
            'acceptedAnswer' => ['@type' => 'Answer', 'text' => $item['a']],
        ],
        $faqItems
    ),
];
$jsonLdFlags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG;
$extraHead = '<script type="application/ld+json">' . json_encode($schema, $jsonLdFlags) . '</script>' . "\n"
    . '  <script type="application/ld+json">' . json_encode($faqSchema, $jsonLdFlags) . '</script>';

require __DIR__ . '/includes/head.php';
require __DIR__ . '/includes/navbar.php';
?>
  <!-- ═══ RAIL LATERAL DE SECCIONES ═══ -->
  <aside class="section-rail" id="sectionRail" aria-label="Secciones de la página">
    <ul>
      <li><a href="#inicio" data-rail="inicio" data-label="Inicio"><span class="rail-label">Inicio</span></a></li>
      <li><a href="#servicios" data-rail="servicios" data-label="Servicios"><span class="rail-label">Servicios</span></a></li>
      <li><a href="#estilo" data-rail="estilo" data-label="Asesor de estilo"><span class="rail-label">Asesor de estilo</span></a></li>
      <li><a href="#experiencia" data-rail="experiencia" data-label="Experiencia"><span class="rail-label">Experiencia</span></a></li>
      <li><a href="#ritual" data-rail="ritual" data-label="Paso a paso"><span class="rail-label">Paso a paso</span></a></li>
      <li><a href="#barberos" data-rail="barberos" data-label="Maestros"><span class="rail-label">Maestros</span></a></li>
      <li><a href="#galeria" data-rail="galeria" data-label="Lookbook"><span class="rail-label">Lookbook</span></a></li>
      <li><a href="#resenas" data-rail="resenas" data-label="Reseñas"><span class="rail-label">Reseñas</span></a></li>
      <li><a href="#ubicacion" data-rail="ubicacion" data-label="Visítanos"><span class="rail-label">Visítanos</span></a></li>
      <li><a href="#faq" data-rail="faq" data-label="FAQ"><span class="rail-label">Preguntas frecuentes</span></a></li>
    </ul>
  </aside>

  <main id="contenido">
<?php
require __DIR__ . '/includes/sections/hero.php';
require __DIR__ . '/includes/sections/marquee.php';
require __DIR__ . '/includes/sections/stats.php';
require __DIR__ . '/includes/sections/services.php';
require __DIR__ . '/includes/sections/style-finder.php';
require __DIR__ . '/includes/sections/experience.php';
require __DIR__ . '/includes/sections/ritual.php';
require __DIR__ . '/includes/sections/barbers.php';
require __DIR__ . '/includes/sections/lookbook.php';
require __DIR__ . '/includes/sections/reviews.php';
require __DIR__ . '/includes/sections/location.php';
require __DIR__ . '/includes/sections/faq.php';
require __DIR__ . '/includes/sections/cta.php';
?>
  </main>
  <a href="https://wa.me/<?= h(bk_digits($bkConfig['ownerWhatsapp'] ?? '18095550199')) ?>" class="floating-wa-btn" id="floatingWaBtn" data-tooltip="Escríbenos por WhatsApp" target="_blank" rel="noopener" aria-label="Escribir a <?= h($bkConfig['brandName'] ?? 'BarberKing') ?> por WhatsApp">
    <?= bk_icon('whatsapp', 22) ?>
  </a>
  <a href="agendar.php" class="btn btn-gold btn-sm floating-book-btn" id="floatingBookBtn" data-tooltip="Reserva tu cita">
    <?= bk_icon('calendar', 16) ?> Reservar cita
  </a>
  <button type="button" class="back-to-top" id="backToTop" aria-label="Volver arriba" title="Volver arriba">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
  </button>

  <!-- ═══ AMPLIACIÓN DE FOTOS (LIGHTBOX) ═══ -->
  <div class="bk-lightbox" id="bkLightbox" role="dialog" aria-modal="true" aria-label="Trabajos reales ampliados" hidden>
    <button type="button" class="bk-lightbox-close" id="lbClose" aria-label="Cerrar foto"><?= bk_icon('x', 20) ?></button>
    <button type="button" class="bk-lightbox-nav prev" id="lbPrev" aria-label="Foto anterior"><?= bk_icon('chevron-left', 22) ?></button>
    <figure class="bk-lightbox-figure">
      <img id="lbImage" src="" alt="" />
      <figcaption><strong id="lbTitle"></strong><span id="lbCaption"></span></figcaption>
    </figure>
    <button type="button" class="bk-lightbox-nav next" id="lbNext" aria-label="Foto siguiente"><?= bk_icon('chevron-right', 22) ?></button>
  </div>
<?php
require __DIR__ . '/includes/footer.php';
require __DIR__ . '/includes/foot.php';
