-- ============================================================
--  BARBERKING - MIGRACIÓN 0006: RECORDATORIO DE CORTE A 28 DÍAS
-- ============================================================
UPDATE settings
SET value = '28', updated_at = datetime('now')
WHERE key = 'reminder_haircut_days' AND value = '21';
