<?php
/**
 * Cabecera HTML compartida (<head>) + capas ambientales.
 *
 * Variables opcionales:
 *  - $pageTitle       (string)
 *  - $pageDescription (string)
 *  - $extraStyles     (string[]) hojas de estilo adicionales
 *  - $extraHead       (string)   HTML extra para el <head>
 *  - $bodyClass       (string)
 */
$pageTitle = $pageTitle ?? (($bkConfig['brandName'] ?? 'BarberKing') . ' — Alta Barbería Futurista & Reservas');
$pageDescription = $pageDescription ?? 'Agenda tu cita en BarberKing. Alta barbería futurista con confirmación instantánea por WhatsApp y correo electrónico para ti y para el dueño.';
$extraStyles = $extraStyles ?? [];
$extraHead = $extraHead ?? '';
$bodyClass = $bodyClass ?? '';
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$favicon = 'data:image/svg+xml,' . rawurlencode(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0b0b0e"/><g fill="none" stroke="#e2be6c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 44h36"/><path d="M16 39l5-21 11 10 11-10 5 21H16z"/></g></svg>'
);
?>
<!DOCTYPE html>
<html lang="es" class="no-js">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title><?= h($pageTitle) ?></title>
  <meta name="description" content="<?= h($pageDescription) ?>" />
  <meta name="theme-color" content="#060607" />
  <meta name="color-scheme" content="dark" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="<?= h($pageTitle) ?>" />
  <meta property="og:description" content="<?= h($pageDescription) ?>" />
  <meta property="og:image" content="images/hero-barbershop.webp" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" type="image/svg+xml" href="<?= h($favicon) ?>" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="preload" as="image" href="images/hero-barbershop.webp" fetchpriority="high" />
  <link rel="stylesheet" href="assets/css/styles.css" />
  <?php foreach ($extraStyles as $style): ?>
  <link rel="stylesheet" href="<?= h($style) ?>" />
  <?php endforeach; ?>
  <script>document.documentElement.classList.replace('no-js', 'js');(function(){try{var t=localStorage.getItem('barberking_theme');if(!t&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches)t='light';if(t==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}})();</script>
  <?= $extraHead ?>
</head>
<body<?= $bodyClass !== '' ? ' class="' . h($bodyClass) . '"' : '' ?>>
  <a class="skip-link" href="#contenido">Saltar al contenido principal</a>
  <div class="ambient-canvas" aria-hidden="true"></div>
  <div class="ambient-grain" aria-hidden="true"></div>
  <div class="scroll-progress" id="scrollProgress" aria-hidden="true"></div>
