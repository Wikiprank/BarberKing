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
$pageDescription = 'Agenda tu cita en ' . ($bkConfig['brandName'] ?? 'BarberKing') . ': alta barbería futurista con confirmación instantánea por WhatsApp y correo electrónico para ti y para el dueño.';
$isAdmin = false;
$footerScripts = ['assets/js/config.js', 'assets/js/app.js'];

// Datos estructurados para buscadores (JSON-LD)
$schema = [
    '@context'    => 'https://schema.org',
    '@type'       => 'HairSalon',
    'name'        => $bkConfig['brandName'] ?? 'BarberKing',
    'description' => $bkConfig['tagline'] ?? 'Alta Barbería Futurista & Precisión Real',
    'image'       => 'images/hero-barbershop.webp',
    'telephone'   => $bkConfig['ownerPhone'] ?? '',
    'email'       => $bkConfig['ownerEmail'] ?? '',
    'priceRange'  => '$$',
    'address'     => [
        '@type'           => 'PostalAddress',
        'streetAddress'   => $bkConfig['address'] ?? '',
        'addressLocality' => $bkConfig['city'] ?? '',
    ],
    'openingHours' => 'Tu-Su 10:00-21:00',
];
$extraHead = '<script type="application/ld+json">' . json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) . '</script>';

require __DIR__ . '/includes/head.php';
require __DIR__ . '/includes/navbar.php';
?>
  <main id="contenido">
<?php
require __DIR__ . '/includes/sections/hero.php';
require __DIR__ . '/includes/sections/marquee.php';
require __DIR__ . '/includes/sections/services.php';
require __DIR__ . '/includes/sections/experience.php';
require __DIR__ . '/includes/sections/booking.php';
require __DIR__ . '/includes/sections/barbers.php';
require __DIR__ . '/includes/sections/faq.php';
?>
  </main>
<?php
require __DIR__ . '/includes/footer.php';
require __DIR__ . '/includes/foot.php';
