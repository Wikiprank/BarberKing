# BarberKing — Migraciones D1

Aplica las migraciones en orden sobre la base `barberking-db`:

```powershell
npx wrangler d1 execute barberking-db --remote --file=d1/migrations/0002_reminders.sql
npx wrangler d1 execute barberking-db --remote --file=d1/migrations/0003_services_catalogo.sql
```

## 0003_services_catalogo.sql

Actualiza el catálogo real de servicios y las especialidades de los maestros:

| Servicio | Categoría | Precio | Duración |
| --- | --- | --- | --- |
| Degradado Clásico | Degradado | $25 | 45 min |
| Degradado con Tribales | Diseño | $35 | 60 min |
| Corte Clásico | Corte Clásico | $20 | 30 min |
| Matizado & Colorimetría | Color | $55 | 90 min |

Elimina los servicios anteriores de barba con vapor, toalla caliente, aceites botánicos, mascarillas y masajes.

## 0010_custom_reminders.sql

Crea la tabla `custom_reminders` para programar avisos individuales por cliente (1, 2, 3 semanas o fecha exacta) enviados por WAHA.

## 0009_barber_payments.sql

Crea la tabla `barber_payments` para registrar pagos y comisiones por barbero (pestaña **Control de pagos** del panel).

## 0008_corte_clasico_imagen.sql

Actualiza la imagen del servicio `corte-clasico` a `images/service-clasico.webp`.

## 0007_josue_escobar.sql

Actualiza el nombre y la foto del barbero principal a `Josue Escobar`.

## 0002_reminders.sql

Crea la tabla `reminders` (recordatorios automáticos del Worker) y siembra los ajustes por defecto:

| Ajuste | Valor por defecto | Significado |
| --- | --- | --- |
| `reminder_appointment_enabled` | `1` | Activa el aviso de la cita |
| `reminder_lead_minutes` | `0` | Minutos antes de la cita (`0` = a la hora exacta) |
| `reminder_haircut_enabled` | `1` | Activa el aviso del próximo corte |
| `reminder_haircut_days` | `21` | Días después de la cita para avisar del próximo corte |
| `reminder_haircut_hour` | `10` | Hora local (0-23) en que se envía el aviso del próximo corte |
| `timezone_offset_minutes` | `-240` | Zona horaria de la barbería respecto a UTC (RD = UTC-4 = -240) |

Los ajustes se pueden cambiar desde el panel (`/admin` → **WhatsApp, correo y ajustes**).
El Worker usa un Cron Trigger cada minuto (`[triggers] crons = ["* * * * *"]` en `wrangler.toml`).
