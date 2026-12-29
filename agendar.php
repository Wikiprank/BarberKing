<?php
/**
 * ============================================================
 *  BARBERKING — PÁGINA DEDICADA DE RESERVAS (PHP)
 * ============================================================
 */
declare(strict_types=1);

require __DIR__ . '/includes/bootstrap.php';

$pageTitle = 'Agendar Cita — ' . ($bkConfig['brandName'] ?? 'BarberKing');
$pageDescription = 'Reserva tu cita en línea en ' . ($bkConfig['brandName'] ?? 'BarberKing') . '. Elige servicio, maestro, fecha y horario disponible.';
$isAdmin = false;
$isBookingPage = true;
$footerScripts = [
    'assets/js/config.js',
    'assets/js/app/core.js',
    'assets/js/app/booking.js',
    'assets/js/app/showcase.js',
    'assets/js/app/experience.js',
    'assets/js/app.js',
];

require __DIR__ . '/includes/head.php';
require __DIR__ . '/includes/navbar.php';
?>
  <main id="contenido" class="booking-page-main">
<?php
require __DIR__ . '/includes/sections/booking.php';
?>
  </main>
<?php
require __DIR__ . '/includes/footer.php';
require __DIR__ . '/includes/foot.php';
