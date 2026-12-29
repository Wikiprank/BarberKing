<?php
/**
 * Asesor de Estilo BK: 3 preguntas + resultado dinámico (renderizado por app.js
 * con datos reales de servicios, maestros y disponibilidad). Paridad con index.html.
 */
?>
  <!-- ═══ ASESOR DE ESTILO BK ═══ -->
  <section class="section section-tight-top" id="estilo">
    <div class="container">
      <div class="section-head reveal">
        <div>
          <div class="kicker">Asesor de Estilo BK</div>
          <h2 class="display-h2">Encuentra tu <em>estilo</em> en 10 segundos</h2>
        </div>
        <p class="section-copy">
          Responde tres preguntas rápidas y nuestro asesor te recomienda el servicio y el maestro ideales
          para tu tipo de look, con el próximo cupo disponible en tiempo real.
        </p>
      </div>

      <div class="style-finder reveal" id="styleFinder">
        <div class="sf-panel">
          <div class="sf-progress">
            <span class="sf-progress-label" id="sfStepLabel">Paso 01 / 03</span>
            <div class="sf-progress-bar" aria-hidden="true"><i id="sfProgressFill"></i></div>
            <button type="button" class="sf-reset" id="sfReset" hidden>Reiniciar</button>
          </div>

          <div class="sf-step is-active" data-sf-step="1" data-sf-group="focus">
            <div class="sf-step-tag">01 · Tu objetivo</div>
            <h3 class="sf-question">¿Qué quieres trabajar <em>hoy</em>?</h3>
            <div class="sf-options">
              <button type="button" class="sf-option" data-sf-value="degradado">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('scissors', 18) ?></span>
                <strong>Degradado</strong>
                <small>Clásico, con tribales o con diseño</small>
              </button>
              <button type="button" class="sf-option" data-sf-value="clasico">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('crown', 18) ?></span>
                <strong>Corte clásico</strong>
                <small>Tijera, prolijo y atemporal</small>
              </button>
              <button type="button" class="sf-option" data-sf-value="diseno">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('sparkles', 18) ?></span>
                <strong>Diseños &amp; barba</strong>
                <small>Líneas, tribales y perfilado de barba</small>
              </button>
              <button type="button" class="sf-option" data-sf-value="color">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('bolt', 18) ?></span>
                <strong>Platinados &amp; colorimetría</strong>
                <small>Platinado, matices y color a medida</small>
              </button>
            </div>
          </div>

          <div class="sf-step" data-sf-step="2" data-sf-group="time">
            <div class="sf-step-tag">02 · Tu tiempo</div>
            <h3 class="sf-question">¿Cuánto tiempo tienes <em>para ti</em>?</h3>
            <div class="sf-options">
              <button type="button" class="sf-option" data-sf-value="rapido">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('bolt', 18) ?></span>
                <strong>30–45 min</strong>
                <small>Un corte express, directo al grano</small>
              </button>
              <button type="button" class="sf-option" data-sf-value="normal">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('clock', 18) ?></span>
                <strong>60–90 min</strong>
                <small>El tiempo justo para renovarte</small>
              </button>
              <button type="button" class="sf-option" data-sf-value="libre">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('star', 18) ?></span>
                <strong>Lo que haga falta</strong>
                <small>Quiero la experiencia completa</small>
              </button>
            </div>
            <button type="button" class="sf-step-back" data-sf-back>← Volver</button>
          </div>

          <div class="sf-step" data-sf-step="3" data-sf-group="vibe">
            <div class="sf-step-tag">03 · Tu actitud</div>
            <h3 class="sf-question">¿Qué actitud quieres <em>proyectar</em>?</h3>
            <div class="sf-options">
              <button type="button" class="sf-option" data-sf-value="clasico">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('shield', 18) ?></span>
                <strong>Clásico y limpio</strong>
                <small>Elegancia atemporal</small>
              </button>
              <button type="button" class="sf-option" data-sf-value="atrevido">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('bolt', 18) ?></span>
                <strong>Atrevido y con diseño</strong>
                <small>Personalidad que se nota</small>
              </button>
              <button type="button" class="sf-option" data-sf-value="elegante">
                <span class="sf-opt-icon" aria-hidden="true"><?= bk_icon('crown', 18) ?></span>
                <strong>Elegante y completo</strong>
                <small>Cada detalle cuidado</small>
              </button>
            </div>
            <button type="button" class="sf-step-back" data-sf-back>← Volver</button>
          </div>
        </div>

        <aside class="sf-stage" aria-live="polite">
          <div class="sf-frame">
            <div class="sf-scanline" aria-hidden="true"></div>
            <div class="sf-idle" id="sfIdle">
              <div class="sf-orbit" aria-hidden="true">
                <span class="sf-orbit-core"><?= bk_icon('crown', 26) ?></span>
              </div>
              <span class="sf-idle-kicker">BK · Asesor de Estilo</span>
              <p>Elige tus preferencias y analizaremos tu perfil para recomendarte el servicio y el maestro ideales.</p>
              <div class="sf-idle-steps" aria-hidden="true"><span></span><span></span><span></span></div>
            </div>
            <div class="sf-result" id="sfResult" hidden></div>
          </div>
          <div class="sf-telemetry" id="sfTelemetry" aria-hidden="true">
            <span>BK-ESTILO · <b id="sfTelemetryState">En espera</b></span>
            <span id="sfTelemetryCode">SYS-03</span>
          </div>
        </aside>
      </div>
    </div>
  </section>
