<?php
/**
 * ============================================================
 *  BARBERKING — PANEL PRIVADO DEL DUEÑO (PHP)
 * ============================================================
 *  Estilos en assets/css/admin.css, lógica en assets/js/admin.js
 *  y parciales en includes/admin/.
 */
declare(strict_types=1);

require __DIR__ . '/includes/bootstrap.php';

$pageTitle = 'Panel del Dueño — ' . ($bkConfig['brandName'] ?? 'BarberKing');
$pageDescription = 'Panel privado de administración de reservas de BarberKing.';
$isAdmin = true;
$extraStyles = ['assets/css/admin.css'];
$footerScripts = [
    'assets/js/config.js',
    'assets/js/admin/core.js',
    'assets/js/admin/bookings.js',
    'assets/js/admin/agenda.js',
    'assets/js/admin/clients.js',
    'assets/js/admin/payroll.js',
    'assets/js/admin/custom-reminders.js',
    'assets/js/admin/maintenance.js',
    'assets/js/admin/reminders.js',
    'assets/js/admin/schedule.js',
    'assets/js/admin/settings.js',
    'assets/js/admin.js',
];

require __DIR__ . '/includes/head.php';
require __DIR__ . '/includes/navbar.php';
?>

  <main class="container admin-wrap" id="contenido">
    <?php require __DIR__ . '/includes/admin/admin-login.php'; ?>
    <?php require __DIR__ . '/includes/admin/admin-dashboard.php'; ?>
  </main>

<?php
require __DIR__ . '/includes/foot.php';
