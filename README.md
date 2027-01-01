# BarberKing — Alta Barbería Futurista & Reservas

Página web de lujo futurista (negro obsidiana, oro champán cepillado y tipografía editorial) para **BarberKing**, con panel privado del dueño y alertas por **WhatsApp y correo electrónico** tanto para el **dueño** como para los **clientes**.

---

## Lo que se pulió en esta versión

- **Hero con imagen real**: la fotografía del salón ahora sí se ve de fondo (contexto de apilamiento corregido), con zoom lento, viñeta editorial y HUD flotante de datos.
- **Cinta editorial** en movimiento, barra dorada de progreso de scroll y **enlace activo** en la navegación principal.
- **Animaciones de aparición seguras**: si JavaScript falla o el usuario prefiere movimiento reducido, el contenido siempre se muestra.
- **Imágenes optimizadas en WebP** (se conservan los `.jpg` originales como respaldo).
- **Panel del Dueño rediseñado**: login a pantalla dividida con fotografía, KPIs con iconos, tabla editorial con avatares y pastillas de estado, y ajustes organizados en tarjetas.
- **CSS del admin fuera del PHP**: `admin.php` ya no lleva cientos de líneas de `<style>` inline.
- **Código PHP dividido por responsabilidades**: secciones, pasos de reserva, parciales del panel admin, helpers y rutas de la API.
- **Sincronización con la nube**: al guardar ajustes con un backend activo (PHP + D1 o Worker), se sincronizan también en Cloudflare D1.

---

## Estructura del proyecto

```text
BarberKing/
├─ index.php                  Portada modular (solo orquesta parciales)
├─ admin.php                  Panel privado del dueño (solo orquesta parciales)
├─ index.html / admin.html    Versiones estáticas generadas desde el PHP
│
├─ includes/
│  ├─ bootstrap.php           Carga .env, helpers (h, bk_href, bk_env…) y $bkConfig
│  ├─ icons.php               Biblioteca de iconos SVG inline bk_icon()
│  ├─ head.php                <head>, fuentes, favicon, capas ambientales
│  ├─ navbar.php              Navegación principal + menú móvil (drawer)
│  ├─ footer.php              Pie editorial + wordmark
│  ├─ foot.php                Toast global y scripts
│  ├─ sections/               hero, marquee, services, experience, booking, barbers, faq
│  ├─ booking/                booking-step-1…4 y booking-summary
│  └─ admin/                  admin-login, admin-dashboard, admin-kpis,
│                             admin-bookings-panel, admin-settings-panel
│
├─ assets/
│  ├─ css/styles.css          Sistema visual obsidiana + oro (sitio público)
│  ├─ css/admin.css           Estilos exclusivos del Panel del Dueño
│  └─ js/config.js            Datos de marca, servicios, barberos, PIN y horarios
│     js/app.js               Motor de reservas, notificaciones y UI
│     js/admin.js             Lógica del panel (login, KPIs, tabla, ajustes)
│
├─ api/
│  ├─ index.php               Front controller de la API PHP + D1
│  ├─ helpers/http.php        Respuestas JSON, lectura de body y auth admin
│  ├─ helpers/bookings.php    Mapeos de reservas y ajustes
│  └─ routes/                 health, catalog, availability, bookings, settings
│
├─ config/
│  ├─ d1.php                  Cliente PHP para Cloudflare D1 (HTTP REST API)
│  ├─ cacert.pem              Bundle de CAs para cURL (Windows/XAMPP)
│  └─ env.example             Plantilla de variables .env
│
├─ d1/
│  ├─ schema.sql              Tablas e índices para Cloudflare D1
│  ├─ seed.sql                Servicios, barberos y ajustes iniciales
│  └─ README-D1.md            Guía paso a paso de Cloudflare D1
│
├─ worker/index.js + wrangler.toml   API serverless opcional (Workers + D1)
├─ images/                    Fotografías en WebP optimizado (+ JPG originales)
├─ tools/build-static.php     Regenera index.html y admin.html desde PHP
├─ scripts/deploy-cloudflare.ps1     Crea/configura D1 y sube esquema + seed
└─ server/                    Servidor Node.js + Express opcional (SMTP / WhatsApp)
```

### ¿Dónde edito cada cosa?

| Quiero cambiar… | Archivo |
| --- | --- |
| Datos del negocio, servicios, precios, barberos, PIN | `assets/js/config.js` (o desde **Panel del Dueño → Ajustes**) |
| Colores, tipografías, secciones del sitio público | `assets/css/styles.css` |
| Diseño del login / dashboard / tabla / ajustes | `assets/css/admin.css` y `includes/admin/*.php` |
| Textos y estructura de una sección | `includes/sections/*.php` |
| Pasos del reservador | `includes/booking/*.php` |
| Lógica de reservas y notificaciones | `assets/js/app.js` |
| Lógica del panel del dueño | `assets/js/admin.js` |
| Endpoints de la API PHP | `api/routes/*.php` |
| Datos globales del servidor PHP | `config/env.example` → copiar a `.env` |

---

## Cómo usarla al instante (sin instalar nada)

1. Abre **`index.html`** con doble clic (o recarga la pestaña si ya la tenías abierta).
2. Entra al panel con **`admin.html`** usando el PIN que configures en `ADMIN_PIN` (no hay PIN por defecto; en modo local sin backend se usa `localAdminPin` de `assets/js/config.js`).
3. Edita tu WhatsApp y correo real en **`assets/js/config.js`** o desde **Panel del Dueño → WhatsApp, correo y ajustes**.
4. Para enviar **correos reales gratis a cualquier destinatario**, tienes dos opciones sin dominio:
   - **Gmail con Google Apps Script (recomendado, ~100 correos/día):** sigue los pasos de [Correo automático gratis con tu Gmail](#correo-automático-gratis-con-tu-gmail-apps-script).
   - **EmailJS (200 correos/mes):** actívalo en el panel con tus 4 datos de `emailjs.com`.
   - Con ambos se envían automáticamente los avisos de nuevas citas (dueño y cliente) y los recordatorios de cita y próximo corte. **Resend** solo sirve para enviar a cualquier destinatario si verificas un dominio propio (ver más abajo).
5. **WhatsApp automático (opcional) con WAHA:** si el Worker tiene configurado WAHA (`WAHA_URL`, `WAHA_SESSION` y el secreto `WAHA_API_KEY`), las nuevas citas y los recordatorios se envían solos por WhatsApp. Es una pasarela no oficial: el número puede recibir restricciones si se usa en masa; úsalo con clientes que den su número para su cita. Si no usas WAHA, lo gratis, oficial y sin riesgo es el botón `wa.me` con el mensaje ya escrito:
   - En **Recordatorios** (`/admin`) pulsa **WhatsApp** en el aviso listo: se abre WhatsApp con el texto escrito y el recordatorio se marca como enviado automáticamente.
   - En **Citas agendadas** pulsa **WhatsApp** para abrir el chat del cliente con el mensaje listo.
   - En la reserva confirmada, pulsa **Enviar aviso al Dueño por WhatsApp** o **Guardar pase en mi WhatsApp**.
   - Si algún día quieres automatización total por WhatsApp, necesitas un proveedor externo (WhatsApp Cloud API, Twilio, etc., normalmente de pago) conectado al webhook. Los bots no oficiales pueden hacer que WhatsApp bloquee tu número.

### Correo automático gratis con tu Gmail (Apps Script)

Sin dominio propio, sin Brevo y sin tarjeta: el Worker envía los correos a través de tu propia cuenta de Gmail usando una app web de Google Apps Script (el script ya está en [`scripts/email-apps-script.gs`](scripts/email-apps-script.gs)).

1. Entra a https://script.google.com con tu Gmail → **Nuevo proyecto**.
2. Borra todo y pega el contenido completo de `scripts/email-apps-script.gs`.
3. Pulsa **Implementar → Nueva implementación → Aplicación web**:
   - *Ejecutar como:* **Yo**
   - *Quién tiene acceso:* **Cualquier usuario**
   - Autoriza los permisos de Gmail cuando Google los pida.
4. Copia la URL que termina en `/exec` y guárdala como secreto del Worker (desde la carpeta del proyecto):
   ```powershell
   npx wrangler secret put EMAIL_WEBHOOK_URL
   ```
   (también puedes definirla en `wrangler.toml` como variable).
5. *(Opcional)* Si escribiste una clave en `SHARED_TOKEN` dentro del script, guárdala igual: `npx wrangler secret put EMAIL_WEBHOOK_TOKEN`.
6. En el panel (`/admin` → **WhatsApp, correo y ajustes**) escribe tu Gmail real en **Correo del dueño** y pulsa **Probar notificaciones**.

- Los correos salen desde tu Gmail con el nombre **BarberKing**; responde a ellos quien los reciba y llegarán a tu cuenta.
- Límite de Gmail personal con Apps Script: ~100 correos/día (de sobra para una barbería). Para comprobar que quedó bien, abre la URL `/exec` en el navegador: debe responder `{"ok":true,"service":"BarberKing Gmail"}`.
- **Prioridad de envío del Worker:** Resend (solo si `EMAIL_FROM` es de un dominio verificado) → Gmail/Apps Script (`EMAIL_WEBHOOK_URL`) → Brevo (`BREVO_API_KEY`) → EmailJS (panel) → Resend en modo prueba (`onboarding@resend.dev`, solo al correo dueño).
- **Resend:** con `onboarding@resend.dev` Resend solo permite enviar al correo dueño de la cuenta (error 403 para cualquier otro destinatario). Para enviar a cualquier correo con Resend hay que verificar un dominio en https://resend.com/domains, añadir sus registros DNS y definir `EMAIL_FROM` con ese dominio (ej. `BarberKing <reservas@tudominio.com>`).
- **EmailJS:** alternativa sin dominio (200 correos/mes) conectando tu Gmail; se activa en **Ajustes → Correo automático (EmailJS)**.

### WhatsApp automático con WAHA (opcional)

El Worker puede enviar los WhatsApp automáticamente (aviso de nueva cita al dueño y al cliente, y recordatorios al cliente) usando una instancia de **WAHA (WhatsApp HTTP API)** encendida 24/7 y vinculada a un número de WhatsApp.

1. Ten tu servidor WAHA activo y la sesión en estado `WORKING` (con el teléfono vinculado).
2. Define la URL y la sesión como variables del Worker en `wrangler.toml`:
   ```toml
   WAHA_URL = "https://tu-servidor-waha"
   WAHA_SESSION = "tu-sesion"
   ```
3. Guarda la clave de WAHA como secreto (nunca en el repo ni en el frontend):
   ```powershell
   npx wrangler secret put WAHA_API_KEY
   ```
4. En el panel (`/admin` → **Ajustes**), escribe en **WhatsApp del dueño** el número vinculado a WAHA (solo dígitos con código de país, ej. `584245261358`). En **Correo del dueño** va el correo que quieras.
5. Despliega el Worker y pulsa **Probar notificaciones**: debe enviar el correo y un WhatsApp de prueba al dueño.

- El Worker llama a `POST {WAHA_URL}/api/sendText` con `{ session, chatId: "<solo dígitos>@c.us", text }` y la cabecera `X-Api-Key`.
- Los estados de WhatsApp (`WA Dueño`, `WA Cli`) se guardan en cada reserva y en los recordatorios (canal `WAHA`).
- **Riesgo:** WAHA no es una API oficial de WhatsApp. Si el número envía muchos mensajes a números que no lo conocen, WhatsApp puede restringirlo o bloquearlo; es responsabilidad del dueño usar un número adecuado y solo escribir a clientes que agendaron.
- Si quieres desactivarlo temporalmente sin borrar las variables, el panel no lo requiere: elimina el secreto (`npx wrangler secret delete WAHA_API_KEY`) o quita `WAHA_SESSION` y vuelve a desplegar.

---

## Modo PHP (recomendado para producción)

Con PHP 8.1+ (extensiones `curl` y `openssl` para D1):

```bash
php -S localhost:8000
```

- Sitio público: `http://localhost:8000/index.php`
- Panel del dueño: `http://localhost:8000/admin.php`
- API PHP: `http://localhost:8000/api/index.php?route=health` (con Apache + `.htaccess` también funciona como `/api/health`)

### Sincronizar `index.html` y `admin.html`

Cada vez que cambies algo en los archivos PHP (parciales, textos, estructura), regenera las versiones estáticas:

```bash
php tools/build-static.php
```

El script renderiza `index.php` y `admin.php` con `BK_STATIC=1` (los enlaces apuntan a `.html` en lugar de `.php`) y sobrescribe `index.html` y `admin.html`.

---

## Subir la base de datos a Cloudflare D1

La forma más rápida es el script incluido (requiere Node.js 18+):

```powershell
npx wrangler login
powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1
```

El script:

1. Verifica que tengas sesión activa en Cloudflare.
2. Busca o crea la base D1 `barberking-db` en tu cuenta.
3. Escribe el `database_id` real en `wrangler.toml`.
4. Ejecuta `d1/schema.sql` y `d1/seed.sql` con `--remote`.
5. Verifica las tablas y datos cargados.
6. Te muestra los valores para tu `.env`.

Opciones útiles: `-Login` (abre el login de Wrangler), `-AccountId <id>` (elige la cuenta si tu login tiene varias), `-DeployWorker` (despliega también el Worker y carga el secreto `ADMIN_PIN` desde `.env` o `-AdminPin`), `-DeployPages` (publica `index.html` y `admin.html` con sus assets en Cloudflare Pages), `-PagesProject nombre` (por defecto `barberking`), `-DatabaseName otro-nombre`, `-SkipSeed`.

### Conectar tu PHP a D1

1. Crea un **API Token** en Cloudflare → My Profile → API Tokens → Custom token con permiso **Account → D1 → Edit**.
2. Copia `config/env.example` a `.env` en la raíz y completa:

```env
CF_ACCOUNT_ID=tu_account_id
CF_D1_DATABASE_ID=tu_database_id
CF_API_TOKEN=tu_api_token
ADMIN_PIN=elige-un-pin-seguro
```

3. Abre `admin.php`: el indicador cambiará a **Cloudflare D1** y las reservas/ajustes se guardarán en la nube.

### Worker desplegado (sitio + API sobre D1)

El Worker `barberking` sirve **el sitio web y la API** en la misma URL, y está conectado al repositorio de GitHub (cada `git push` a `main` lo vuelve a desplegar con `wrangler.toml`):

- **Sitio público + panel (Worker):** `https://barberking.bqto.workers.dev/` · panel en `https://barberking.bqto.workers.dev/admin`
- **API (misma URL):** `https://barberking.bqto.workers.dev/api/health`
- **Espejo en Cloudflare Pages:** `https://barberking-1hx.pages.dev/` · panel en `/admin`
- **Repositorio GitHub:** `https://github.com/Wikiprank/BarberKing` (rama `main`)
- **Secreto `ADMIN_PIN`:** configurado en el Worker.
- **`assets/js/config.js`:** su `backendUrl` apunta a `https://barberking.bqto.workers.dev`, igual que `backend_url` en la tabla `settings` de D1.

El Worker publica solo archivos estáticos permitidos por `.assetsignore` (`index.html`, `admin.html`, `assets/` e `images/`); todo lo demás (`.env`, `.git`, PHP, `worker/`, `d1/`, scripts) responde 404. Las rutas `/api/*` las atiende el código del Worker y el resto se sirve como sitio estático.

Con esto, tanto `index.php` / `admin.php` como `index.html` / `admin.html` (incluso abiertos directamente desde el disco con `file://`, servidos por el Worker o por Pages) usan la API del Worker y guardan **reservas, disponibilidad y ajustes en Cloudflare D1**. No necesitas tener PHP corriendo para que el panel funcione.

Para redesplegar manualmente Worker + Pages después de cambios (el Worker también se actualiza solo al hacer `git push`):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1 -AccountId ab64078d392dae383a5028e2373162d6 -DeployWorker -DeployPages
```

> El Worker se despliega con `wrangler.toml` (nombre `barberking`). El proyecto de Pages se actualiza por subida directa con Wrangler (`-DeployPages`), no por cada `git push`. Si cambias PHP/CSS/JS, regenera los estáticos con `php tools/build-static.php` antes de usar `-DeployPages`.

> Si prefieres usar solo la API PHP del mismo dominio, deja `backendUrl: ""` en `assets/js/config.js` y borra la URL en **Ajustes → URL del backend**.

> Guía detallada y alternativas (dashboard web, Worker, etc.): [`d1/README-D1.md`](d1/README-D1.md).

> ¿Buscabas exponer tu PHP local a internet con un túnel? Eso es `cloudflared` (Cloudflare Tunnel), no D1:
> `cloudflared tunnel --url http://localhost:8000`.

---

## Recordatorios automáticos (cita y próximo corte)

Cada reserva programa **dos recordatorios** en la tabla `reminders` de D1:

1. **Recordatorio de cita:** avisa al cliente cuando le toca su cita (a la hora exacta por defecto; se puede configurar para avisar X minutos antes).
2. **Recordatorio de próximo corte:** calcula la fecha de retorno según la frecuencia configurada — por defecto **21 días después** de la cita a las **10:00** hora local — y le dice al cliente que ya le toca cortarse el pelo de nuevo, con enlace para reservar.

**Cómo funciona:**

- El Worker tiene un **Cron Trigger cada minuto** (`[triggers] crons = ["* * * * *"]` en `wrangler.toml`) y un handler `scheduled` que revisa D1 y procesa los recordatorios vencidos.
- Si hay un canal de correo automático activo (**Gmail con Apps Script**, **EmailJS**, **Resend con dominio verificado** o **Brevo**), envía automáticamente los correos de nuevas citas (dueño y cliente) y los recordatorios al cliente. Límites gratuitos: Gmail/Apps Script ~100 correos/día, EmailJS 200 correos/mes, Resend 3,000 correos/mes con dominio verificado. Si **WAHA** está configurado en el Worker, las nuevas citas y los recordatorios también se envían automáticamente por WhatsApp. Si el **webhook de WhatsApp** está activo, hace `POST` con el mensaje al webhook (Make, n8n, Zapier, WhatsApp Cloud API, etc.; normalmente de pago).
- Si no hay ningún canal automático configurado, el recordatorio pasa a estado **Listo para enviar** en el panel: pestaña **Recordatorios** (`/admin`) → botón **WhatsApp** (abre el mensaje ya escrito y lo marca como enviado automáticamente; también puedes pulsar **Marcar enviado**). El botón **Procesar ahora** ejecuta el proceso al instante sin esperar al cron.
- Los estados posibles son: `Programado`, `Listo para enviar`, `Enviado`, `Fallido` y `Cancelado`. Si cancelas o eliminas una cita, sus recordatorios se cancelan automáticamente.

**Configuración en el panel** (`/admin` → **WhatsApp, correo y ajustes** → *Recordatorios automáticos*):

| Ajuste | Clave en D1 `settings` | Por defecto |
| --- | --- | --- |
| Activar recordatorio de cita | `reminder_appointment_enabled` | `1` |
| Minutos antes de la cita | `reminder_lead_minutes` | `0` (a la hora exacta) |
| Activar recordatorio de próximo corte | `reminder_haircut_enabled` | `1` |
| Días después de la cita | `reminder_haircut_days` | `21` |
| Hora local del aviso de corte | `reminder_haircut_hour` | `10` |
| Zona horaria (minutos respecto a UTC) | `timezone_offset_minutes` | `-240` (RD = UTC-4) |

Al cambiar estos ajustes, el Worker recalcula las fechas de los recordatorios pendientes.

**Base D1 existente:** usa el runner de migraciones (registra cada archivo en `schema_migrations` y evita aplicarlo dos veces):

```powershell
npm run db:status:remote
npm run db:migrate:remote
```

En una base creada antes del runner, marca primero las migraciones antiguas ya aplicadas y luego sube las pendientes:

```powershell
node scripts/migrate.mjs mark 0002 0003 0004 0005 0006 0007 0008 0009 0010 --remote
node scripts/migrate.mjs up --remote
```

Las instalaciones nuevas ya incluyen todo en `d1/schema.sql` y `d1/seed.sql`. Más detalles en [`d1/migrations/README.md`](d1/migrations/README.md).

> Nota de Cloudflare: un Cron Trigger nuevo puede tardar hasta ~15 minutos en propagarse la primera vez. Mientras tanto (o si quieres forzarlo), usa **Procesar ahora** en la pestaña **Recordatorios** del panel.

---

## Modo servidor 100% automático (`/server`)

Cuando instales Node.js 18+ o alojes el servidor en Render / Railway:

1. `cd server && npm install`
2. Copia `.env.example` a `.env` y llena `OWNER_WHATSAPP`, `OWNER_EMAIL`, `SMTP_*` y tu proveedor de WhatsApp (`meta`, `twilio` o `ultramsg`).
3. Ejecuta `npm start` y abre `http://localhost:3000`.

---

## Seguridad

- No subas `.env` ni `server/.env` a repositorios públicos (ya están en `.gitignore`).
- Define un PIN secreto propio en `.env` (`ADMIN_PIN=`) y en el Worker (`npx wrangler secret put ADMIN_PIN`). El panel ya no acepta un PIN por defecto: si `ADMIN_PIN` no está configurado, el acceso remoto queda bloqueado. Hay límite de intentos fallidos y comparación en tiempo constante.
- La API PHP y el Worker validan el panel con la cabecera `x-admin-pin`.
