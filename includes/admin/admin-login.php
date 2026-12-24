<?php
/**
 * Pantalla de acceso privado al Panel del Dueño.
 */
$brandName = $bkConfig['brandName'] ?? 'BarberKing';
$isBarberKing = strcasecmp($brandName, 'BarberKing') === 0;
$brandHtml = $isBarberKing ? 'BARBER<span class="king-accent">KING</span>' : h(strtoupper($brandName));
$perks = [
    ['icon' => 'calendar', 'title' => 'Agenda en vivo', 'copy' => 'Citas confirmadas, completadas y canceladas al instante.'],
    ['icon' => 'bell', 'title' => 'Alertas 4×', 'copy' => 'WhatsApp y correo para el dueño y para cada cliente.'],
    ['icon' => 'cloud', 'title' => 'Cloudflare D1', 'copy' => 'Base de datos serverless sincronizada con tu web.'],
];
?>
    <!-- ACCESO PRIVADO -->
    <section id="loginScreen" class="login-shell reveal">
      <div class="login-showcase">
        <div class="login-showcase-bg" aria-hidden="true"></div>
        <div class="login-showcase-content">
          <span class="brand login-brand">
            <span class="brand-mark" aria-hidden="true"><?= bk_icon('crown', 20) ?></span>
            <span><?= $brandHtml ?></span>
          </span>

          <div class="login-showcase-copy">
            <div class="kicker">Acceso privado</div>
            <h1 class="display-h2">El control de tu <em>imperio.</em></h1>
            <p>Administra reservas, horarios y alertas de <?= h($brandName) ?> desde un solo lugar diseñado para ti.</p>
          </div>

          <ul class="login-perks">
            <?php foreach ($perks as $perk): ?>
            <li>
              <span class="login-perk-icon"><?= bk_icon($perk['icon'], 17) ?></span>
              <div>
                <strong><?= h($perk['title']) ?></strong>
                <span><?= h($perk['copy']) ?></span>
              </div>
            </li>
            <?php endforeach; ?>
          </ul>
        </div>
      </div>

      <div class="login-panel">
        <div class="login-panel-inner">
          <span class="login-lock" aria-hidden="true"><?= bk_icon('lock', 22) ?></span>
          <div class="kicker">Panel del Dueño</div>
          <h2 class="login-title">Bienvenido de nuevo</h2>
          <p class="login-copy">Ingresa tu PIN para gestionar las reservas de <?= h($brandName) ?> y la configuración de notificaciones.</p>

          <form id="loginForm" class="login-form">
            <div class="field">
              <label for="pinInput">PIN de administrador</label>
              <div class="pin-wrap">
                <input type="password" id="pinInput" name="pin" placeholder="Escribe tu PIN" autocomplete="current-password" required />
                <button type="button" class="pin-toggle" id="pinToggle" aria-label="Mostrar u ocultar PIN"><?= bk_icon('eye', 17) ?></button>
              </div>
            </div>
            <button type="submit" class="btn btn-gold login-submit">
              Ingresar al panel
              <?= bk_icon('arrow-right', 16) ?>
            </button>
          </form>

          <p id="loginErr" class="login-error" style="display:none;" role="alert"></p>

          <div class="login-foot">
            <span><span class="live-dot"></span> Acceso privado</span>
            <span><?= h($brandName) ?> · Owner OS</span>
          </div>
        </div>
      </div>
    </section>
