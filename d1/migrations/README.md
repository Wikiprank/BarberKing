# BarberKing — Migraciones D1

Aplica las migraciones en orden sobre la base `barberking-db`:

```powershell
npx wrangler d1 execute barberking-db --remote --file=d1/migrations/0002_reminders.sql
```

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
