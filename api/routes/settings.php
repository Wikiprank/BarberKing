<?php
/**
 * Rutas de configuración y diagnóstico (admin):
 *   GET  /api/settings
 *   PUT  /api/settings
 *   POST /api/test-notifications
 */
declare(strict_types=1);

if (!function_exists('bk_route_get_settings')) {
    function bk_route_get_settings(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        bk_json(['settings' => bk_settings_map($d1)]);
    }
}

if (!function_exists('bk_route_put_settings')) {
    function bk_route_put_settings(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $body = bk_body();
        if (!$body) {
            bk_json(['ok' => true]);
        }

        // Si se toca el horario, recalcular la etiqueta pública con los datos
        // finales (mezclando lo ya guardado) para que la página web siempre
        // muestre el horario configurado en el panel. Paridad con el Worker.
        $scheduleKeys = ['open_hour', 'close_hour', 'slot_interval_minutes', 'closed_days_json'];
        if (array_intersect($scheduleKeys, array_keys($body)) !== []) {
            $existing = bk_settings_map($d1);
            $openHour = (int) ($body['open_hour'] ?? $existing['open_hour'] ?? 10);
            $closeHour = (int) ($body['close_hour'] ?? $existing['close_hour'] ?? 21);
            $closedRaw = (string) ($body['closed_days_json'] ?? $existing['closed_days_json'] ?? '[1]');
            $closedDays = json_decode($closedRaw, true);
            if (!is_array($closedDays)) {
                $closedDays = [1];
            }
            $body['hours_label'] = bk_build_hours_label($openHour, $closeHour, $closedDays);
        }

        // Un solo UPSERT multi-fila: evita una llamada HTTP a D1 por cada ajuste.
        $placeholders = [];
        $params = [];
        foreach ($body as $key => $value) {
            $val = is_string($value) ? $value : (string) json_encode($value, JSON_UNESCAPED_UNICODE);
            $placeholders[] = "(?, ?, datetime('now'))";
            $params[] = (string) $key;
            $params[] = $val;
        }

        $sql = "INSERT INTO settings (key, value, updated_at) VALUES "
            . implode(', ', $placeholders)
            . " ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')";

        $d1->query($sql, $params);
        bk_json(['ok' => true]);
    }
}

if (!function_exists('bk_route_test_notifications')) {
    function bk_route_test_notifications(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $d1->first('SELECT 1 AS ok');
        bk_json(['message' => 'Conexión PHP → Cloudflare D1 verificada correctamente.']);
    }
}
