<?php
/**
 * Paso 04 — Formulario de Datos y Confirmación
 */
?>
              <!-- STEP 4 -->
              <div class="step-panel" data-panel="4">
                <h3 class="stage-title">Tus datos de confirmación</h3>
                <p class="stage-sub">Recibirás tu pase digital en tu WhatsApp y correo electrónico, igual que el dueño.</p>

                <form id="bookingForm" novalidate>
                  <div class="form-grid">
                    <div class="field full">
                      <label for="clientName">Nombre y apellido *</label>
                      <input type="text" id="clientName" placeholder="Ej. Carlos Mendoza" required />
                    </div>

                    <div class="field">
                      <label for="clientPhone">Número de WhatsApp *</label>
                      <div class="phone-group">
                        <select id="phoneCountry" aria-label="Código de país">
                          <option value="1">DO/US +1</option>
                          <option value="52">MX +52</option>
                          <option value="57">CO +57</option>
                          <option value="58">VE +58</option>
                          <option value="34">ES +34</option>
                          <option value="54">AR +54</option>
                          <option value="56">CL +56</option>
                          <option value="51">PE +51</option>
                          <option value="593">EC +593</option>
                          <option value="507">PA +507</option>
                          <option value="506">CR +506</option>
                          <option value="502">GT +502</option>
                        </select>
                        <input type="tel" id="clientPhone" placeholder="809 555 1234" required />
                      </div>
                      <small>Solo números, sin espacios ni guiones.</small>
                    </div>

                    <div class="field">
                      <label for="clientEmail">Correo electrónico *</label>
                      <input type="email" id="clientEmail" placeholder="carlos@correo.com" required />
                      <small>Te enviaremos tu confirmación y código VIP.</small>
                    </div>

                    <div class="field full">
                      <label for="clientNotes">Preferencias o notas (opcional)</label>
                      <textarea id="clientNotes" rows="3" placeholder="Ej. Degradado medio, barba perfilada, poca tijera arriba…"></textarea>
                    </div>
                  </div>

                  <div class="form-error" id="formError"></div>

                  <div class="booking-nav">
                    <button type="button" class="btn btn-glass" data-prev="3">← Volver</button>
                    <button type="submit" class="btn btn-gold" id="confirmBookingBtn">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg>
                      Confirmar cita y enviar alertas
                    </button>
                  </div>
                </form>
              </div>
