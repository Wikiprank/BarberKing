<?php
/**
 * Paso 04 — Formulario de Datos y Confirmación.
 */
$countries = [
    '58'  => 'VE +58',
    '1'   => 'DO/US +1',
    '52'  => 'MX +52',
    '57'  => 'CO +57',
    '34'  => 'ES +34',
    '54'  => 'AR +54',
    '56'  => 'CL +56',
    '51'  => 'PE +51',
    '593' => 'EC +593',
    '507' => 'PA +507',
    '506' => 'CR +506',
    '502' => 'GT +502',
];
?>
              <!-- PASO 4 -->
              <div class="step-panel" data-panel="4">
                <div class="step-heading">
                  <div>
                    <h3 class="stage-title">Tus datos de confirmación</h3>
                    <p class="stage-sub">Recibirás tu pase digital en tu WhatsApp y correo electrónico, igual que el dueño.</p>
                  </div>
                  <span class="stage-chip"><?= bk_icon('check', 14) ?> 04 / 04</span>
                </div>

                <button type="button" class="saved-profile-chip" id="savedProfileChip"></button>

                <form id="bookingForm" novalidate>
                  <div class="form-grid">
                    <div class="field full">
                      <label for="clientName">Nombre y apellido *</label>
                      <input type="text" id="clientName" name="clientName" placeholder="Ej. Carlos Mendoza" autocomplete="name" required />
                    </div>

                    <div class="field">
                      <label for="clientPhone">Número de WhatsApp *</label>
                      <div class="phone-group">
                        <select id="phoneCountry" aria-label="Código de país">
                          <?php foreach ($countries as $code => $label): ?>
                          <option value="<?= h((string) $code) ?>"><?= h($label) ?></option>
                          <?php endforeach; ?>
                        </select>
                        <input type="tel" id="clientPhone" name="clientPhone" placeholder="424 526 1358" autocomplete="tel-national" inputmode="numeric" required />
                      </div>
                      <small>Solo números, sin espacios ni guiones.</small>
                    </div>

                    <div class="field">
                      <label for="clientEmail">Correo electrónico *</label>
                      <input type="email" id="clientEmail" name="clientEmail" placeholder="carlos@correo.com" autocomplete="email" required />
                      <small>Te enviaremos tu confirmación y código VIP.</small>
                    </div>

                    <div class="field full">
                      <label for="clientNotes">Preferencias o notas (opcional)</label>
                      <textarea id="clientNotes" name="clientNotes" rows="3" placeholder="Ej. Degradado medio, tribales en el lado, poca tijera arriba…"></textarea>
                    </div>
                  </div>

                  <div class="form-error" id="formError" role="alert"></div>

                  <div class="booking-nav">
                    <button type="button" class="btn btn-glass" data-prev="3"><?= bk_icon('arrow-left', 15) ?> Volver</button>
                    <button type="submit" class="btn btn-gold" id="confirmBookingBtn">
                      <?= bk_icon('check', 16) ?>
                      Confirmar cita y enviar alertas
                    </button>
                  </div>
                </form>
              </div>
