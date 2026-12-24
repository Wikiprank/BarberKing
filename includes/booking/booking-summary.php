<?php
/**
 * Panel lateral / resumen en vivo de la reserva.
 */
?>
            <!-- Resumen en vivo -->
            <aside class="booking-aside" aria-label="Resumen de la cita">
              <div>
                <div class="aside-label">Resumen de tu reserva</div>
                <div class="aside-summary-list">
                  <div class="sum-row"><span>Servicio</span><strong id="sumService">—</strong></div>
                  <div class="sum-row"><span>Duración</span><strong class="mono" id="sumDuration">—</strong></div>
                  <div class="sum-row"><span>Maestro</span><strong id="sumBarber">—</strong></div>
                  <div class="sum-row"><span>Fecha</span><strong id="sumDate">—</strong></div>
                  <div class="sum-row"><span>Hora</span><strong class="mono" id="sumTime">—</strong></div>
                </div>
                <div class="sum-total">
                  <span>Total estimado</span>
                  <strong id="sumPrice">$0</strong>
                </div>
                <p class="sum-note"><?= bk_icon('shield', 14) ?> Pago en el salón · Sin cargos online</p>
              </div>

              <div class="aside-channels">
                <h4><?= bk_icon('bell', 15) ?> Alertas activadas al confirmar</h4>
                <ul>
                  <li><span class="dot-mini wa"></span> WhatsApp → Dueño <?= h($bkConfig['brandName'] ?? 'BarberKing') ?></li>
                  <li><span class="dot-mini wa"></span> WhatsApp → Cliente</li>
                  <li><span class="dot-mini gold"></span> Correo → Dueño <?= h($bkConfig['brandName'] ?? 'BarberKing') ?></li>
                  <li><span class="dot-mini gold"></span> Correo → Cliente</li>
                </ul>
              </div>
            </aside>
