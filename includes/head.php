<?php
/**
 * Cabecera HTML compartida (<head>)
 * Variables opcionales:
 *  - $pageTitle (string)
 *  - $pageDescription (string)
 *  - $extraHead (string)
 */
$pageTitle = $pageTitle ?? 'BarberKing — Alta Barbería Futurista & Reservas';
$pageDescription = $pageDescription ?? 'Agenda tu cita en BarberKing. Alta barbería futurista con confirmación instantánea por WhatsApp y correo electrónico para ti y para el dueño.';
$extraHead = $extraHead ?? '';
?>
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= h($pageTitle) ?></title>
  <meta name="description" content="<?= h($pageDescription) ?>" />
  <link rel="stylesheet" href="styles.css" />
  <?= $extraHead ?>
</head>
<body>
  <div class="ambient-canvas" aria-hidden="true"></div>
  <div class="ambient-grain" aria-hidden="true"></div>
