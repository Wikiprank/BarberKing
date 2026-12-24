# BarberKing — Guía para crear y conectar Cloudflare D1

Tu proyecto ya incluye **todo listo** para trabajar con **Cloudflare D1 (SQLite serverless)**:

- `d1/schema.sql` — Tablas (`settings`, `services`, `barbers`, `bookings`, `notification_logs`) e índices.
- `d1/seed.sql` — Datos iniciales (servicios, barberos y configuración).
- `wrangler.toml` — Configuración lista para Cloudflare Workers + D1.
- `worker/index.js` — API serverless conectada directamente a D1 (`env.DB`).
- `config/d1.php` — Cliente PHP que se conecta a Cloudflare D1 por HTTP REST API (cURL).
- `api/index.php` — Endpoints REST en PHP (`/api/health`, `/api/availability`, `/api/bookings`, `/api/settings`).
- `config/env.example` — Plantilla de variables `.env`.

---

## Opción 1 — Crear la base de datos D1 con Wrangler CLI (Recomendado)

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
   Obtendrás una URL como `https://barberking-api.tu-subdominio.workers.dev`. Pégala en **Panel del Dueño → Ajustes → URL del backend** (o en `config.js` en `backendUrl`).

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
5. El indicador superior cambiará automáticamente a **Cloudflare D1 Activo**.

> **Nota de seguridad:** Nunca subas el archivo `.env` a un repositorio público de GitHub.
