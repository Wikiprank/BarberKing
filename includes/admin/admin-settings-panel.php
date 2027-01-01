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
                <div class="field"><label for="setCity">Ciudad</label><input type="text" id="setCity" placeholder="Barquisimeto" /></div>
                <div class="field"><label for="setMapLat">Latitud (Google Maps)</label><input type="text" id="setMapLat" placeholder="10.033776" inputmode="decimal" /></div>
                <div class="field"><label for="setMapLng">Longitud (Google Maps)</label><input type="text" id="setMapLng" placeholder="-69.360216" inputmode="decimal" /></div>
 <div class="field"><label for="setSlotInterval">Espera entre cortes / intervalo de horarios (minutos)</label><input type="number" id="setSlotInterval" min="15" max="240" step="5" value="45" inputmode="numeric" /></div>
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
                  <p class="hint">Gratis hasta 200 correos/mes en emailjs.com. También puedes usar tu Gmail gratis con Apps Script (ver README). Envía automáticamente los avisos de nuevas citas y los recordatorios al dueño y al cliente.</p>
                </div>
              </div>
              <div class="settings-fields">
                <label class="check-row"><input type="checkbox" id="setEjEnabled" /> <span>Activar envío automático con EmailJS (gratis)</span></label>
                <div class="field"><label for="setEjPublic">Public Key</label><input type="text" id="setEjPublic" placeholder="Tu Public Key" /></div>
                <div class="field"><label for="setEjService">Service ID</label><input type="text" id="setEjService" placeholder="service_xxxxxxx" /></div>
                <div class="field"><label for="setEjClientTpl">Template ID (Cliente)</label><input type="text" id="setEjClientTpl" placeholder="template_cliente" /></div>
                <div class="field"><label for="setEjOwnerTpl">Template ID (Dueño)</label><input type="text" id="setEjOwnerTpl" placeholder="template_dueno" /></div>
                <p class="settings-note">Cómo activarlo gratis: 1) crea tu cuenta en <a href="https://www.emailjs.com/" target="_blank" rel="noopener">emailjs.com</a>; 2) conecta tu correo (Gmail u otro); 3) crea una plantilla con las variables <code>{{subject}}</code>, <code>{{message}}</code>, <code>{{to_email}}</code> y <code>{{to_name}}</code>; 4) copia aquí tu Public Key, Service ID y los Template ID. Cada reserva envía hasta 2 correos (dueño y cliente).</p>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <span class="settings-icon"><?= bk_icon('bolt', 18) ?></span>
                <div>
                  <h3>Webhook WhatsApp</h3>
                  <p class="hint">Opcional solo si quieres automatizar WhatsApp con Make, n8n, Zapier o un proveedor externo (normalmente de pago). El envío automático con WAHA se configura en el Worker (ver README); si no, lo gratis es enviar desde Recordatorios con un clic.</p>
                </div>
              </div>
              <div class="settings-fields">
                <label class="check-row"><input type="checkbox" id="setWaHookEnabled" /> <span>Activar webhook automático</span></label>
                <div class="field"><label for="setWaHookUrl">URL del webhook</label><input type="url" id="setWaHookUrl" placeholder="https://hook.us1.make.com/..." /></div>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <span class="settings-icon"><?= bk_icon('bell', 18) ?></span>
                <div>
                  <h3>Recordatorios automáticos</h3>
                  <p class="hint">El Worker revisa D1 cada minuto y envía: cita a la hora programada y próximo corte calculado.</p>
                </div>
              </div>
              <div class="settings-fields">
                <label class="check-row"><input type="checkbox" id="setRemApptEnabled" /> <span>Recordatorio de cita (cuando le toca)</span></label>
                <div class="field"><label for="setRemLeadMin">Avisar cuántos minutos antes (0 = a la hora exacta)</label><input type="number" id="setRemLeadMin" min="0" max="1440" step="5" /></div>
                <label class="check-row"><input type="checkbox" id="setRemHairEnabled" /> <span>Recordatorio para el próximo corte</span></label>
                <div class="field"><label for="setRemHairDays">Días después de la cita (por defecto 21 = 3 semanas)</label><input type="number" id="setRemHairDays" min="7" max="90" step="1" /></div>
                <div class="field"><label for="setRemHairHour">Hora local para avisar del próximo corte (0-23)</label><input type="number" id="setRemHairHour" min="0" max="23" step="1" /></div>
                <div class="field"><label for="setRemTzHours">Zona horaria UTC de la barbería (RD = -4)</label><input type="number" id="setRemTzHours" min="-12" max="14" step="1" /></div>
                <p class="settings-note">Envío automático gratis por correo: activa EmailJS arriba o usa tu Gmail gratis con Apps Script (ver README). Por WhatsApp: si el Worker tiene WAHA configurado, los recordatorios se envían automáticamente; si no, el recordatorio aparece en la pestaña <strong>Recordatorios</strong> y se envía con un clic en el botón <strong>WhatsApp</strong> (abre el mensaje ya escrito y lo marca como enviado). El webhook es opcional para automatizar con servicios externos.</p>
              </div>
            </section>

            <section class="settings-card">
              <div class="settings-card-head">
                <span class="settings-icon"><?= bk_icon('cloud', 18) ?></span>
                <div>
                  <h3>Cloudflare D1 / Base de datos</h3>
                  <p class="hint">Estado de la base de datos: <strong id="d1StatusText"><?= $d1Ready ? 'Conectado (.env)' : 'Usando el Worker configurado' ?></strong></p>
                </div>
              </div>
              <div class="settings-fields">
                <p class="settings-note">
                  El sitio y el panel guardan reservas, catálogo y ajustes en Cloudflare D1. La URL de la API se define en
                  <code>assets/js/config.js</code> (<code>backendUrl</code>); si la dejas vacía se usa la API PHP del mismo dominio
                  (<code>api/index.php</code> con <code>.env</code>). Revisa <code>d1/README-D1.md</code> para el paso a paso.
                </p>
                <div class="d1-quickinfo">
                  <span class="dot-mini <?= $d1Ready ? 'ok' : 'gold' ?>"></span>
                  <?= $d1Ready ? 'Credenciales D1 detectadas en el servidor PHP.' : 'Sin credenciales D1 en .env: se usará el Worker configurado en config.js.' ?>
                </div>
              </div>
            </section>
          </div>

          <div class="settings-savebar">
            <p><?= bk_icon('shield', 15) ?> Los cambios se guardan directamente en la base de datos Cloudflare D1.</p>
            <button type="submit" class="btn btn-gold"><?= bk_icon('check', 16) ?> Guardar configuración</button>
          </div>
        </form>

        <div class="settings-card maintenance-card">
          <div class="settings-card-head">
            <span class="settings-icon"><?= bk_icon('cloud', 18) ?></span>
            <div>
              <h3>Conexión y limpieza de datos</h3>
              <p class="hint">Comprueba que D1 y WhatsApp (WAHA) estén conectados, o reinicia los datos operativos.</p>
            </div>
          </div>
          <div class="settings-fields">
            <div id="connStatus" class="conn-status">Comprobando conexión…</div>
            <button type="button" class="icon-btn" id="checkConnBtn"><?= bk_icon('refresh', 14) ?> Verificar conexión</button>
            <div class="backup-zone">
              <strong>Respaldos y exportación</strong>
              <p class="hint">Descarga una copia completa en JSON o las citas en CSV. El Worker también guarda una copia automática semanal en D1 y limpia registros antiguos cada día.</p>
              <div class="backup-actions">
                <button type="button" class="icon-btn" id="backupDownloadBtn">Descargar respaldo JSON</button>
                <button type="button" class="icon-btn" id="backupCsvBtn">Descargar citas CSV</button>
                <button type="button" class="icon-btn" id="backupSnapshotBtn">Crear copia ahora</button>
                <button type="button" class="icon-btn" id="maintenanceRunBtn">Ejecutar limpieza</button>
              </div>
              <p class="hint" id="backupInfo" style="margin:0.6rem 0 0;">Cargando estado de respaldos…</p>
            </div>
            <div class="danger-zone">
              <strong>Zona de peligro</strong>
              <p class="hint">Elimina todas las citas, recordatorios, pagos e historial de notificaciones. <b>Conserva los maestros, servicios y ajustes</b> para que el sitio siga funcionando.</p>
              <button type="button" class="btn btn-sm danger-reset-btn" id="resetDataBtn"><?= bk_icon('trash', 15) ?> Limpiar base de datos (dejar maestros)</button>
            </div>
          </div>
        </div>
      </div>
