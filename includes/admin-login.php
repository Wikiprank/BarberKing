<?php
/**
 * Pantalla de acceso privado al Panel del Dueño
 */
?>
    <!-- LOGIN -->
    <section id="loginScreen" class="login-card">
      <div class="kicker" style="justify-content:center;">Acceso Privado</div>
      <h1 class="display-h2" style="font-size:2.1rem; margin-bottom:0.55rem;">Panel del <em>Dueño</em></h1>
      <p style="color:var(--text-2); font-size:0.9rem; font-weight:300; margin-bottom:1.8rem;">
        Ingresa tu PIN para administrar las reservas de BarberKing y configurar WhatsApp, correo electrónico y Cloudflare D1.
      </p>
      <form id="loginForm" style="display:grid; gap:1rem;">
        <div class="field" style="text-align:left;">
          <label for="pinInput">PIN de administrador</label>
          <input type="password" id="pinInput" placeholder="Por defecto: barberking2026" required />
        </div>
        <button type="submit" class="btn btn-gold" style="width:100%;">Ingresar al panel</button>
      </form>
      <p id="loginErr" style="color:var(--err); font-size:0.82rem; margin-top:0.85rem; display:none;"></p>
    </section>
