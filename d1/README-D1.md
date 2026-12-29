# BarberKing — Guía para crear y conectar Cloudflare D1

Tu proyecto ya incluye **todo listo** para trabajar con **Cloudflare D1 (SQLite serverless)**:

- `d1/schema.sql` — Tablas (`settings`, `services`, `barbers`, `bookings`, `notification_logs`) e índices.
- `d1/seed.sql` — Datos iniciales (servicios, barberos y configuración) con imágenes `.webp`.
- `wrangler.toml` — Configuración lista para Cloudflare Workers + D1.
- `worker/index.js` — API serverless conectada directamente a D1 (`env.DB`).
- `config/d1.php` — Cliente PHP que se conecta a Cloudflare D1 por HTTP REST API (cURL).
- `config/cacert.pem` — Bundle de certificados para cURL (útil en Windows/XAMPP; se activa con `CF_CA_BUNDLE=config/cacert.pem` en `.env`).
- `api/` — API REST en PHP dividida en `index.php` (front controller), `helpers/` y `routes/` (`health`, `catalog`, `availability`, `bookings`, `settings`).
- `config/env.example` — Plantilla de variables `.env`.
- `scripts/deploy-cloudflare.ps1` — Script que crea/configura D1 y sube el esquema + seed automáticamente.

---

## Opción 0 — Script automático (recomendado)

Requiere Node.js 18+ y PowerShell.

```powershell
npx wrangler login
powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1
```

El script hace por ti:

1. Comprueba la sesión con `npx wrangler whoami`.
2. Busca la base `barberking-db` en tu cuenta o la crea con `npx wrangler d1 create`.
3. Escribe el `database_id` real en `wrangler.toml`.
4. Aplica `d1/schema.sql` y `d1/seed.sql` con `--remote`.
5. Verifica cuántos servicios, barberos y ajustes quedaron cargados.
6. Imprime tu Account ID, Database ID y los valores que deben ir en `.env`.

Parámetros disponibles:

| Parámetro | Efecto |
| --- | --- |
| `-Login` | Ejecuta `npx wrangler login` antes de continuar |
| `-AccountId "<id>"` | Elige la cuenta de Cloudflare cuando el login tiene varias (o define `CLOUDFLARE_ACCOUNT_ID`) |
| `-DeployWorker` | Ejecuta `npx wrangler deploy` y carga el secreto `ADMIN_PIN` en el Worker (lo toma de `.env` o de `-AdminPin`) |
| `-AdminPin "<pin>"` | PIN del panel que se guardará como secreto del Worker al usar `-DeployWorker` |
| `-DeployPages` | Publica `index.html`, `admin.html`, `assets/` e `images/*.webp` en Cloudflare Pages |
| `-PagesProject "barberking"` | Nombre del proyecto de Pages (por defecto `barberking`; si no existe lo crea) |
| `-DatabaseName "otro-nombre"` | Usa otro nombre de base D1 |
| `-SkipSeed` | No vuelve a cargar `d1/seed.sql` |

> Nota: el script ejecuta Wrangler fuera de la carpeta del proyecto para que el `CF_API_TOKEN` (solo D1) de `.env` no interfiera con la sesión OAuth al desplegar el Worker.

---

## Opción 1 — Crear la base de datos D1 con Wrangler CLI (manual)

Requiere Node.js 18+.

1. **Inicia sesión en Cloudflare:**
   ```bash
   npx wrangler login
   ```
2. **Crea la base de datos D1:**
   ```bash
   npx wrangler d1 create barberking-db
   ```
   Copia el `database_id` que imprime en la consola y pégalo en `wrangler.toml` reemplazando `REEMPLAZA_CON_TU_DATABASE_ID`.
3. **Ejecuta el esquema y los datos iniciales:**
   ```bash
   npx wrangler d1 execute barberking-db --remote --file=d1/schema.sql
   npx wrangler d1 execute barberking-db --remote --file=d1/seed.sql
   ```
4. **(Opcional) Despliega la API en Cloudflare Workers:**
   ```bash
   npx wrangler secret put ADMIN_PIN
   npx wrangler deploy
   ```
   Obtendrás una URL como `https://barberking.tu-subdominio.workers.dev`. Pégala en **Panel del Dueño → Ajustes → URL del backend** (o en `assets/js/config.js` como `backendUrl`).

   **Estado actual del proyecto:** el Worker `barberking` está desplegado en `https://barberking.bqto.workers.dev/` (sirve el sitio, el panel en `/admin` y la API en `/api/*`; secreto `ADMIN_PIN` configurado, base `barberking-db`) y está conectado a GitHub para redesplegarse en cada push. El sitio también está publicado como espejo en Cloudflare Pages en `https://barberking-1hx.pages.dev/` (panel en `/admin`). El repositorio GitHub `https://github.com/Wikiprank/BarberKing` (rama `main`) está sincronizado. `assets/js/config.js` usa `https://barberking.bqto.workers.dev` como `backendUrl` y D1 guarda `backend_url` con el mismo valor; por eso el sitio y el panel guardan todo en D1 desde el Worker, desde Pages, desde el disco (`file://`) o con PHP. Para redesplegar Worker + Pages manualmente: `powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1 -AccountId ab64078d392dae383a5028e2373162d6 -DeployWorker -DeployPages` (el proyecto de Pages se actualiza por subida directa con Wrangler, no automáticamente por `git push`).

---

## Opción 2 — Crear la base de datos D1 desde el navegador (Dashboard)

1. Entra a [Cloudflare Dashboard](https://dash.cloudflare.com) → **Storage & Databases → D1 SQL Database**.
2. Haz clic en **Create database** y nómbrala `barberking-db`.
3. Abre la pestaña **Console** y pega primero el contenido de `d1/schema.sql` (Execute) y luego `d1/seed.sql` (Execute).
4. Copia tu **Account ID** y tu **Database ID**.

---

## Conectar tu proyecto PHP a Cloudflare D1

1. Copia `config/env.example` y guárdalo como `.env` en la raíz del proyecto (o `config/.env`).
2. Crea un API Token en Cloudflare (**My Profile → API Tokens → Create Token**) con el permiso **Account → D1 → Edit**.
3. Completa en `.env`:
   ```env
   CF_ACCOUNT_ID=tu_account_id
   CF_D1_DATABASE_ID=tu_database_id
   CF_API_TOKEN=tu_api_token
   ADMIN_PIN=tu_pin_seguro
   ```
4. Abre tu sitio en PHP (`index.php` y `admin.php`) usando XAMPP, Laragon, hosting cPanel o:
   ```bash
   php -S localhost:8000
   ```
5. El indicador superior cambiará automáticamente a **Cloudflare D1**.

### Comprobar la API PHP

```bash
curl "http://localhost:8000/api/index.php?route=health"
```

Debe responder con `"ok": true` y `"database": "cloudflare-d1"`. Si falta alguna variable de `.env`, la API responde `503` y el frontend sigue funcionando en modo navegador (localStorage).

### Sincronización de ajustes

Con el backend activo, el **Panel del Dueño → Ajustes** lee y guarda la configuración también en la tabla `settings` de D1 (claves `brand_name`, `address`, `owner_*`, `emailjs_*`, `whatsapp_webhook_*`, `reminder_*`, `timezone_offset_minutes`, `backend_url`).

### Recordatorios automáticos (migración 0002)

Las instalaciones nuevas ya crean la tabla `reminders` y los ajustes por defecto con `d1/schema.sql` + `d1/seed.sql`. Si tu base `barberking-db` ya existía, aplica una sola vez:

```bash
npx wrangler d1 execute barberking-db --remote --file=d1/migrations/0002_reminders.sql
```

Esto crea la tabla `reminders` y siembra `reminder_appointment_enabled=1`, `reminder_lead_minutes=0`, `reminder_haircut_enabled=1`, `reminder_haircut_days=21`, `reminder_haircut_hour=10` y `timezone_offset_minutes=-240`. El Worker procesa los recordatorios con el Cron Trigger `* * * * *` (`[triggers]` en `wrangler.toml`); el panel (`/admin` → **Recordatorios**) permite verlos, enviarlos gratis por WhatsApp (un clic abre el mensaje y lo marca como enviado), marcarlos como enviados o ejecutar **Procesar ahora**. Con `emailjs_*` configurado, el Worker también envía automáticamente los correos de nuevas citas (dueño y cliente) y los recordatorios al cliente. Lo mismo ocurre con Gmail gratis vía Google Apps Script (`EMAIL_WEBHOOK_URL`), Brevo (`BREVO_API_KEY`) o Resend con dominio verificado (`EMAIL_FROM`). Detalles en [`d1/migrations/README.md`](migrations/README.md) y en el `README.md` principal.

---

## Subir la base desde cero (resumen)

```powershell
npx wrangler login
powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1
```

> **Nota de seguridad:** Nunca subas el archivo `.env` a un repositorio público de GitHub (ya está en `.gitignore`).
