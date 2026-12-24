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
        foreach ($body as $key => $value) {
            $val = is_string($value) ? $value : (string) json_encode($value, JSON_UNESCAPED_UNICODE);
            $d1->query(
                "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')",
                [(string) $key, $val]
            );
        }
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
