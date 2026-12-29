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
$pageDescription = ($bkConfig['brandName'] ?? 'BarberKing') . ' ' . ($bkConfig['brandSubtitle'] ?? 'Escobar') . ': cortes de precisión, rituales de barba y reserva online instantánea con confirmación por WhatsApp y correo. Sin filas ni esperas.';
$isAdmin = false;
$footerScripts = ['assets/js/config.js', 'assets/js/app.js'];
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
  <main id="contenido">
<?php
require __DIR__ . '/includes/sections/hero.php';
require __DIR__ . '/includes/sections/marquee.php';
require __DIR__ . '/includes/sections/services.php';
require __DIR__ . '/includes/sections/experience.php';
require __DIR__ . '/includes/sections/barbers.php';
require __DIR__ . '/includes/sections/reviews.php';
require __DIR__ . '/includes/sections/location.php';
require __DIR__ . '/includes/sections/faq.php';
require __DIR__ . '/includes/sections/cta.php';
?>
  </main>
  <a href="https://wa.me/<?= h(bk_digits($bkConfig['ownerWhatsapp'] ?? '18095550199')) ?>" class="floating-wa-btn" id="floatingWaBtn" target="_blank" rel="noopener" aria-label="Escribir a <?= h($bkConfig['brandName'] ?? 'BarberKing') ?> por WhatsApp">
    <?= bk_icon('whatsapp', 22) ?>
  </a>
  <a href="agendar.php" class="btn btn-gold btn-sm floating-book-btn" id="floatingBookBtn">
    <?= bk_icon('calendar', 16) ?> Reservar cita
  </a>
<?php
require __DIR__ . '/includes/footer.php';
require __DIR__ . '/includes/foot.php';
