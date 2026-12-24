<?php
/**
 * BarberKing — Página principal modular en PHP
 * Cada sección vive en su propio archivo dentro de /includes
 */
require __DIR__ . '/includes/bootstrap.php';

$pageTitle = ($bkConfig['brandName'] ?? 'BarberKing') . ' — Alta Barbería Futurista & Reservas';
$isAdmin = false;
$footerScripts = ['config.js', 'app.js'];

require __DIR__ . '/includes/head.php';
require __DIR__ . '/includes/navbar.php';
require __DIR__ . '/includes/hero.php';
require __DIR__ . '/includes/services.php';
require __DIR__ . '/includes/experience.php';
require __DIR__ . '/includes/booking.php';
require __DIR__ . '/includes/barbers.php';
require __DIR__ . '/includes/footer.php';
