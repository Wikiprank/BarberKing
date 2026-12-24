# BarberKing — Alta Barbería Futurista & Reservas

Página web de lujo futurista (negro obsidiana, oro champán cepillado y tipografía editorial) para **BarberKing**, con panel privado del dueño y alertas por **WhatsApp y correo electrónico** tanto para el **dueño** como para los **clientes**.

---

## Archivos principales
- **`index.php`** — Web principal modular en PHP (carga cada sección desde `/includes/*.php`).
- **`admin.php`** — Panel privado del dueño modular en PHP (**PIN por defecto:** `barberking2026`).
- **`includes/`** — Parciales PHP independientes (`head.php`, `navbar.php`, `hero.php`, `services.php`, `experience.php`, `booking.php`, `booking-step-1.php` … `booking-step-4.php`, `booking-summary.php`, `barbers.php`, `footer.php`, `admin-login.php`, `admin-dashboard.php`, `bootstrap.php`).
- **`index.html` / `admin.html`** — Versiones estáticas sincronizadas (abribles con doble clic sin servidor).
- **`config.js`** — Cambia datos de BarberKing, precios, horarios, barberos, WhatsApp y correo del dueño.
- **`styles.css`** — Sistema visual obsidian + brushed gold 100% responsive para teléfonos, laptops y PCs.
- **`d1/`** — Base de datos **Cloudflare D1** (`schema.sql`, `seed.sql` y guía `README-D1.md`).
- **`worker/index.js` + `wrangler.toml`** — API serverless en Cloudflare Workers conectada a D1.
- **`config/d1.php` + `api/index.php`** — Conector y API REST en PHP para usar Cloudflare D1 desde hosting PHP (`XAMPP`, `Laragon`, `cPanel`).
- **`images/`** — Fotografías editoriales en alta calidad.
- **`server/`** — Servidor opcional Node.js + Express para envíos **100% automáticos** en segundo plano (SMTP + Meta Cloud API / Twilio / UltraMsg).

---

## Cómo usarla al instante (sin instalar nada)
1. Abre **`index.html`** con doble clic (o recarga la pestaña si ya la tenías abierta).
2. Edita tu WhatsApp y correo real en **`config.js`** o desde **`admin.html` → WhatsApp, correo y ajustes**.
3. Para enviar **correos reales gratis** sin servidor, activa **EmailJS** (200 correos/mes gratis en `emailjs.com`) y pega tus 4 datos en el Panel del Dueño.
4. Para **WhatsApp automático** puedes conectar un webhook de Make / n8n / Zapier o usar el botón instantáneo `wa.me` que se genera en cada reserva para el dueño y para el cliente.

## Modo servidor 100% automático (`/server`)
Cuando instales Node.js 18+ o alojes el servidor en Render / Railway:
1. `cd server && npm install`
2. Copia `.env.example` a `.env` y llena `OWNER_WHATSAPP`, `OWNER_EMAIL`, `SMTP_*` y tu proveedor de WhatsApp (`meta`, `twilio` o `ultramsg`).
3. Ejecuta `npm start` y abre `http://localhost:3000`.
