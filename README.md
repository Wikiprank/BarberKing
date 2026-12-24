# BarberKing — Alta Barbería Futurista & Reservas

Página web de lujo futurista (negro obsidiana, oro champán cepillado y tipografía editorial) para **BarberKing**, con panel privado del dueño y alertas por **WhatsApp y correo electrónico** tanto para el **dueño** como para los **clientes**.

---

## Archivos principales
- **`index.html`** — Web principal (Hero editorial con dock en vivo, colección de servicios a sangre, galería bento, Booking Studio de 4 pasos, Pase VIP con QR y equipo de maestros).
- **`admin.html`** — Panel privado del dueño (**PIN por defecto:** `barberking2026`).
- **`config.js`** — Cambia datos de BarberKing, precios, horarios, barberos, WhatsApp y correo del dueño.
- **`styles.css`** — Sistema visual obsidian + brushed gold (`Outfit`, `Instrument Serif`, `JetBrains Mono`).
- **`images/`** — Fotografías editoriales en alta calidad (`hero-barbershop.jpg`, `tools-editorial.jpg`, `service-fade.jpg`, `service-beard.jpg`, `service-vip.jpg`, `service-color.jpg`, `barber-1.jpg`, `barber-2.jpg`).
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
