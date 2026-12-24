<?php
/**
 * Pestaña: Configuración (datos del negocio, EmailJS, webhook y D1).
 */
$d1Ready = !empty($bkConfig['d1Configured']);
?>
      <!-- PESTAÑA: AJUSTES -->
      <div id="tabSettings" class="panel-box" style="display:none;">
        <form id="settingsForm">
          <div class="settings-grid">
            <section class="settings-card">
              <div class="settings-card-head">
                <span class="settings-icon"><?= bk_icon('crown', 18) ?></span>
                <div>
                  <h3>Datos de <?= h($bkConfig['brandName'] ?? 'BarberKing') ?> &amp; Dueño</h3>
                  <p class="hint">A este WhatsApp y correo llegarán las alertas de cada nueva cita.</p>
                </div>
              </div>
              <div class="settings-fields">
                <div class="field"><label for="setBrandName">Nombre comercial</label><input type="text" id="setBrandName" /></div>
                <div class="field"><label for="setAddress">Dirección</label><input type="text" id="setAddress" /></div>
                <div class="field"><label for="setOwnerName">Nombre del dueño</label><input type="text" id="setOwnerName" /></div>
                <div class="field"><label for="setOwnerWA">WhatsApp del dueño (solo dígitos con código de país)</label><input type="text" id="setOwnerWA" placeholder="18095550199" inputmode="numeric" /></div>
                <div class="field"><label for="setOwnerEmail">Correo del dueño</label><input type="email" id="setOwnerEmail" placeholder="dueno@barberking.com" /></div>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <span class="settings-icon"><?= bk_icon('mail', 18) ?></span>
                <div>
                  <h3>Correo automático (EmailJS)</h3>
                  <p class="hint">Gratis hasta 200 correos/mes en emailjs.com. Envía al dueño y al cliente sin servidor.</p>
                </div>
              </div>
              <div class="settings-fields">
                <label class="check-row"><input type="checkbox" id="setEjEnabled" /> <span>Activar envío automático con EmailJS</span></label>
                <div class="field"><label for="setEjPublic">Public Key</label><input type="text" id="setEjPublic" placeholder="Tu Public Key" /></div>
                <div class="field"><label for="setEjService">Service ID</label><input type="text" id="setEjService" placeholder="service_xxxxxxx" /></div>
                <div class="field"><label for="setEjClientTpl">Template ID (Cliente)</label><input type="text" id="setEjClientTpl" placeholder="template_cliente" /></div>
                <div class="field"><label for="setEjOwnerTpl">Template ID (Dueño)</label><input type="text" id="setEjOwnerTpl" placeholder="template_dueno" /></div>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <span class="settings-icon"><?= bk_icon('bolt', 18) ?></span>
                <div>
                  <h3>Webhook WhatsApp</h3>
                  <p class="hint">Opcional para automatizar WhatsApp desde Make, n8n o Zapier sin montar servidor.</p>
                </div>
              </div>
              <div class="settings-fields">
                <label class="check-row"><input type="checkbox" id="setWaHookEnabled" /> <span>Activar webhook automático</span></label>
                <div class="field"><label for="setWaHookUrl">URL del webhook</label><input type="url" id="setWaHookUrl" placeholder="https://hook.us1.make.com/..." /></div>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <span class="settings-icon"><?= bk_icon('cloud', 18) ?></span>
                <div>
                  <h3>Cloudflare D1 / Backend</h3>
                  <p class="hint">Estado de la base de datos: <strong id="d1StatusText"><?= $d1Ready ? 'Conectado (.env)' : 'Pendiente de configurar' ?></strong></p>
                </div>
              </div>
              <div class="settings-fields">
                <div class="field"><label for="setBackendUrl">URL del backend / Cloudflare Worker</label><input type="url" id="setBackendUrl" placeholder="https://barberking-api.tu-subdominio.workers.dev" /></div>
                <p class="settings-note">
                  Pega aquí la URL de tu Worker desplegado o configura <code>.env</code> para conectar D1 vía PHP.
                  Revisa <code>d1/README-D1.md</code> para el paso a paso.
                </p>
                <div class="d1-quickinfo">
                  <span class="dot-mini <?= $d1Ready ? 'ok' : 'gold' ?>"></span>
                  <?= $d1Ready ? 'Credenciales D1 detectadas en el servidor PHP.' : 'Sin credenciales D1 en .env: funcionando en modo navegador o Worker.' ?>
                </div>
              </div>
            </section>
          </div>

          <div class="settings-savebar">
            <p><?= bk_icon('shield', 15) ?> Los cambios se guardan en este dispositivo y, si hay backend activo, también en Cloudflare D1.</p>
            <button type="submit" class="btn btn-gold"><?= bk_icon('check', 16) ?> Guardar configuración</button>
          </div>
        </form>
      </div>
