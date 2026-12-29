<?php
/**
 * Sección Visítanos: dirección, horario semanal (hidratado por app.js desde CFG.schedule),
 * WhatsApp directo y cómo llegar. Paridad con index.html.
 */
$brandName    = $bkConfig['brandName'] ?? 'BarberKing';
$brandSub     = $bkConfig['brandSubtitle'] ?? 'Escobar';
$bkAddress    = $bkConfig['address'] ?? 'Urbanización La Carucieña, Av. 2, Sector 2, esquina Calle 7';
$bkCity       = $bkConfig['city'] ?? 'Barquisimeto';
$bkHours      = $bkConfig['hoursLabel'] ?? 'Mar – Dom · 10:00 AM – 9:00 PM';
$bkPhone      = $bkConfig['ownerPhone'] ?? '+1 (809) 555-0199';
$bkWaDigits   = bk_digits($bkConfig['ownerWhatsapp'] ?? '18095550199');
$bkFullAddress = $bkCity !== '' && stripos($bkAddress, $bkCity) === false ? $bkAddress . ', ' . $bkCity : $bkAddress;
$bkMapLat     = (float) ($bkConfig['mapLat'] ?? 10.033776);
$bkMapLng     = (float) ($bkConfig['mapLng'] ?? -69.360216);
$bkMapsQuery  = ($bkMapLat !== 0.0 || $bkMapLng !== 0.0) ? $bkMapLat . ',' . $bkMapLng : $bkFullAddress;
$bkMapsUrl    = 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode((string) $bkMapsQuery);
$bkWaUrl      = 'https://wa.me/' . $bkWaDigits . '?text=' . rawurlencode('Hola ' . $brandName . ' 👋 Quiero información sobre sus servicios y disponibilidad.');
$bkWeekRows   = [
    ['day' => 1, 'label' => 'Lunes',     'closed' => true],
    ['day' => 2, 'label' => 'Martes',    'closed' => false],
    ['day' => 3, 'label' => 'Miércoles', 'closed' => false],
    ['day' => 4, 'label' => 'Jueves',    'closed' => false],
    ['day' => 5, 'label' => 'Viernes',   'closed' => false],
    ['day' => 6, 'label' => 'Sábado',    'closed' => false],
    ['day' => 0, 'label' => 'Domingo',   'closed' => false],
];
?>
  <!-- ═══ VISÍTANOS / UBICACIÓN ═══ -->
  <section class="section" id="ubicacion">
    <div class="container">
      <div class="section-head reveal">
        <div>
          <div class="kicker">Visítanos</div>
          <h2 class="display-h2">Tu próximo corte te <em>espera</em></h2>
        </div>
        <p class="section-copy">
          Trabajamos con agenda por cita: llegas a tu hora, sin filas y con tu maestro asignado. Escríbenos
          si tienes alguna duda antes de venir.
        </p>
      </div>

      <div class="location-grid reveal">
        <div class="location-info">
          <div class="location-list">
            <div class="location-item">
              <span class="loc-icon" aria-hidden="true"><?= bk_icon('pin', 18) ?></span>
              <div>
                <small>Dirección</small>
                <strong id="locationAddress"><?= h($bkAddress) ?></strong>
                <div class="location-sub" id="locationCity"><?= h($bkCity) ?></div>
              </div>
            </div>
            <div class="location-item">
              <span class="loc-icon" aria-hidden="true"><?= bk_icon('clock', 18) ?></span>
              <div>
                <small>Horario de atención</small>
                <strong id="locationHoursLabel"><?= h($bkHours) ?></strong>
                <div class="location-sub">Atención por cita · Pago en el salón</div>
              </div>
            </div>
            <div class="location-item">
              <span class="loc-icon" aria-hidden="true"><?= bk_icon('whatsapp', 18) ?></span>
              <div>
                <small>WhatsApp directo</small>
                <strong id="locationPhone"><?= h($bkPhone) ?></strong>
                <div class="location-sub">Te respondemos en horario de atención</div>
              </div>
            </div>
          </div>

          <div class="location-actions">
            <a href="<?= h($bkMapsUrl) ?>" id="locationMapsBtn" target="_blank" rel="noopener" class="btn btn-gold">
              <?= bk_icon('pin', 16) ?>
              Cómo llegar
            </a>
            <a href="<?= h($bkWaUrl) ?>" id="locationWaBtn" target="_blank" rel="noopener" class="btn btn-wa">
              <?= bk_icon('whatsapp', 16) ?>
              Escribir por WhatsApp
            </a>
          </div>
        </div>

        <aside class="location-card" aria-label="Horario semanal">
          <div class="location-map" aria-hidden="true">
            <span class="map-road map-road-a"></span>
            <span class="map-road map-road-b"></span>
            <div class="map-pin">
              <span class="map-pin-ring"></span>
              <span class="brand-mark"><?= bk_icon('crown', 24) ?></span>
            </div>
            <div class="map-label">
              <span class="kicker"><?= h($brandName) ?> · <?= h($brandSub) ?></span>
              <strong id="locationMapCity"><?= h($bkCity) ?></strong>
            </div>
          </div>
          <div class="location-hours">
            <h3>Horario semanal <span class="loc-status" id="locationOpenBadge">Por cita</span></h3>
            <div class="hours-grid" id="locationHoursGrid">
              <?php foreach ($bkWeekRows as $row): ?>
              <div class="hours-row<?= $row['closed'] ? ' closed' : '' ?>" data-day="<?= (int) $row['day'] ?>">
                <span><?= h($row['label']) ?></span>
                <strong><?= $row['closed'] ? 'Cerrado' : '10:00 AM – 9:00 PM' ?></strong>
              </div>
              <?php endforeach; ?>
            </div>
            <p class="location-note">Sin cargos por reservar · Cancelación o cambio por WhatsApp</p>
          </div>
        </aside>
      </div>
    </div>
  </section>
