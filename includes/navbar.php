<?php
/**
 * Barra de navegación principal + menú móvil (drawer).
 * Variable opcional: $isAdmin (bool)
 */
$isAdmin = $isAdmin ?? false;
$isBookingPage = $isBookingPage ?? false;
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$isBarberKing = strcasecmp($brandName, 'BarberKing') === 0;
$brandHtml = $isBarberKing
    ? 'BARBER<span class="king-accent">KING</span>'
    : h(strtoupper($brandName));
$adminHref = 'admin.php';
$homeHref = 'index.php';
$bookingHref = 'agendar.php';
$navPrefix = $isBookingPage ? 'index.php' : '';
$navItems = [
    $navPrefix . '#servicios'   => 'Servicios',
    $navPrefix . '#experiencia' => 'Experiencia',
    $navPrefix . '#barberos'    => 'Maestros',
    $navPrefix . '#resenas'     => 'Reseñas',
    $navPrefix . '#faq'         => 'FAQ',
];
$drawerItems = $isBookingPage
    ? array_merge([$homeHref => 'Inicio'], $navItems, [$navPrefix . '#estilo' => 'Asesor de estilo', $navPrefix . '#ritual' => 'Paso a paso', $navPrefix . '#galeria' => 'Lookbook', $navPrefix . '#ubicacion' => 'Visítanos'])
    : array_merge($navItems, [$navPrefix . '#estilo' => 'Asesor de estilo', $navPrefix . '#ritual' => 'Paso a paso', $navPrefix . '#galeria' => 'Lookbook', $navPrefix . '#ubicacion' => 'Visítanos']);
?>
  <!-- ═══ NAVBAR ═══ -->
  <header class="navbar<?= ($isAdmin || $isBookingPage) ? ' scrolled' : '' ?>" id="navbar">
    <div class="container nav-inner">
      <a href="<?= ($isAdmin || $isBookingPage) ? h($homeHref) : '#inicio' ?>" class="brand" id="brandLogo" aria-label="<?= h($brandName) ?> — inicio">
        <span class="brand-mark" aria-hidden="true"><?= bk_icon('crown', 20) ?></span>
        <span class="brand-text">
          <span id="brandLogoText"><?= $brandHtml ?></span>
          <span class="brand-sub"><?= h(strtoupper($bkConfig['brandSubtitle'] ?? 'ESCOBAR')) ?></span>
        </span>
      </a>

      <?php if (!$isAdmin): ?>
        <nav class="nav-pill-menu" aria-label="Navegación principal">
          <?php foreach ($navItems as $href => $label): ?>
          <a href="<?= h($href) ?>"<?= $isBookingPage ? '' : ' data-nav="' . h(ltrim($href, '#')) . '"' ?>><?= h($label) ?></a>
          <?php endforeach; ?>
        </nav>

        <div class="nav-actions">
          <span class="nav-status-pill" id="navStatusPill" aria-live="polite">Verificando horario…</span>
          <button type="button" class="theme-toggle-btn" id="themeToggle" aria-label="Cambiar a modo oscuro" aria-pressed="true" title="Cambiar a modo oscuro">
            <?= bk_icon('sun', 17, 'icon-sun') ?>
            <?= bk_icon('moon', 17, 'icon-moon') ?>
          </button>
          <a href="<?= h($adminHref) ?>" class="btn btn-glass btn-sm nav-admin-link">
            <?= bk_icon('lock', 15) ?>
            Panel Admin
          </a>
          <a href="<?= h($bookingHref) ?>" class="btn btn-gold btn-sm">Reservar cita</a>
          <button type="button" class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Abrir menú" aria-controls="mobileDrawer" aria-expanded="false">
            <?= bk_icon('menu', 20) ?>
          </button>
        </div>
      <?php else: ?>
        <div class="nav-actions">
          <span class="nav-status-pill" id="navStatusPill" aria-live="polite">Verificando horario…</span>
          <button type="button" class="theme-toggle-btn" id="themeToggle" aria-label="Cambiar a modo oscuro" aria-pressed="true" title="Cambiar a modo oscuro">
            <?= bk_icon('sun', 17, 'icon-sun') ?>
            <?= bk_icon('moon', 17, 'icon-moon') ?>
          </button>
          <span class="mode-pill" id="adminModeBadge">Verificando…</span>
          <a href="<?= h($homeHref) ?>" class="btn btn-glass btn-sm"><?= bk_icon('arrow-left', 15) ?> Ver sitio web</a>
          <button type="button" class="btn btn-outline-gold btn-sm" id="logoutBtn" style="display:none;"><?= bk_icon('logout', 15) ?> Salir</button>
        </div>
      <?php endif; ?>
    </div>
  </header>

  <?php if (!$isAdmin): ?>
  <!-- Menú móvil -->
  <div id="mobileDrawer" class="mobile-drawer" aria-hidden="true">
    <nav aria-label="Navegación móvil">
      <div class="drawer-head">
        <span class="kicker">Navegación</span>
        <button type="button" class="drawer-close" id="mobileMenuClose" aria-label="Cerrar menú"><?= bk_icon('x', 20) ?></button>
      </div>
      <?php foreach ($drawerItems as $href => $label): ?>
      <a href="<?= h($href) ?>" class="drawer-link"><?= h($label) ?></a>
      <?php endforeach; ?>
      <a href="<?= h($bookingHref) ?>" class="btn btn-gold drawer-cta"><?= bk_icon('calendar', 16) ?> Reservar cita</a>
      <a href="<?= h($adminHref) ?>" class="drawer-link gold"><?= bk_icon('lock', 16) ?> Panel Admin →</a>
    </nav>
  </div>
  <?php endif; ?>
