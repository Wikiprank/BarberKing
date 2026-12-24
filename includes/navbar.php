<?php
/**
 * Barra de navegación principal + menú móvil (drawer)
 * Variable opcional: $isAdmin (bool)
 */
$isAdmin = $isAdmin ?? false;
?>
  <!-- ═══ NAVBAR ═══ -->
  <header class="navbar<?= $isAdmin ? ' scrolled' : '' ?>" id="navbar">
    <div class="container nav-inner">
      <a href="<?= $isAdmin ? 'index.php' : '#inicio' ?>" class="brand" id="brandLogo">
        <span class="brand-mark" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 18h18"/>
            <path d="M4 15l2-9 6 5 6-5 2 9H4z"/>
          </svg>
        </span>
        <span id="brandLogoText">BARBER<span class="king-accent">KING</span></span>
      </a>

      <?php if (!$isAdmin): ?>
        <nav class="nav-pill-menu" aria-label="Navegación principal">
          <a href="#servicios">Servicios</a>
          <a href="#experiencia">La Experiencia</a>
          <a href="#agendar">Agendar</a>
          <a href="#barberos">Maestros</a>
        </nav>

        <div class="nav-actions">
          <a href="admin.php" class="btn btn-glass btn-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            Panel Dueño
          </a>
          <a href="#agendar" class="btn btn-gold btn-sm">Reservar cita</a>
          <button type="button" class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Abrir menú" aria-controls="mobileDrawer" aria-expanded="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <line x1="4" y1="8" x2="20" y2="8"/>
              <line x1="4" y1="16" x2="20" y2="16"/>
            </svg>
          </button>
        </div>
      <?php else: ?>
        <div class="nav-actions">
          <span class="mode-pill" id="adminModeBadge">Verificando…</span>
          <a href="index.php" class="btn btn-glass btn-sm">← Ver sitio web</a>
          <button type="button" class="btn btn-outline-gold btn-sm" id="logoutBtn" style="display:none;">Salir</button>
        </div>
      <?php endif; ?>
    </div>
  </header>

  <?php if (!$isAdmin): ?>
  <!-- Mobile Drawer -->
  <div id="mobileDrawer" class="mobile-drawer" aria-hidden="true">
    <nav aria-label="Navegación móvil">
      <a href="#servicios" class="drawer-link">Servicios</a>
      <a href="#experiencia" class="drawer-link">La Experiencia</a>
      <a href="#agendar" class="drawer-link">Agendar Cita</a>
      <a href="#barberos" class="drawer-link">Maestros</a>
      <a href="admin.php" class="drawer-link gold">Panel del Dueño →</a>
    </nav>
  </div>
  <?php endif; ?>
