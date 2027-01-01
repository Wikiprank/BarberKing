<?php
/**
 * Mantenimiento del panel (admin):
 *   GET  /api/connection-status  → estado de D1 y WAHA (sin enviar mensajes)
 *   POST /api/reset-data         → limpia datos operativos conservando maestros
 */
declare(strict_types=1);

if (!function_exists('bk_route_connection_status')) {
    function bk_route_connection_status(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        try {
            $d1->first('SELECT 1 AS ok');
            $d1State = 'ok';
        } catch (Throwable $e) {
            $d1State = 'error: ' . $e->getMessage();
        }
        $settings = bk_settings_map($d1);
        $wahaUrl = rtrim(trim((string) ($settings['waha_url'] ?? '')), '/');
        $wahaSession = trim((string) ($settings['waha_session'] ?? ''));
        $wahaKey = trim((string) ($settings['waha_api_key'] ?? ''));
        if ($wahaUrl === '' || $wahaSession === '') {
            $wa = ['state' => 'not_configured', 'detail' => 'Configura WAHA en el Cloudflare Worker'];
        } else {
            $ch = curl_init($wahaUrl . '/api/sessions');
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 20,
                CURLOPT_HTTPHEADER => $wahaKey !== '' ? ['X-Api-Key: ' . $wahaKey] : []
            ]);
            $raw = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $err = curl_error($ch);
            curl_close($ch);
            if ($raw === false || $code >= 400) {
                $wa = ['state' => 'error', 'detail' => 'No se pudo contactar WAHA: ' . ($err ?: "HTTP $code")];
            } else {
                $sessions = json_decode((string) $raw, true);
                $found = null;
                if (is_array($sessions)) {
                    foreach ($sessions as $s) {
                        if (($s['name'] ?? '') === $wahaSession || ($s['id'] ?? '') === $wahaSession) { $found = $s; break; }
                    }
                }
                $status = strtoupper((string) ($found['status'] ?? ''));
                $wa = $found === null
                    ? ['state' => 'missing_session', 'detail' => "La sesión \"$wahaSession\" no aparece en WAHA"]
                    : ($status === 'WORKING'
                        ? ['state' => 'working', 'detail' => "Sesión $wahaSession ACTIVA (WORKING)"]
                        : ['state' => $found['status'] ?? 'unknown', 'detail' => "Sesión $wahaSession: " . ($found['status'] ?? 'sin estado')]);
            }
        }
        bk_json(['ok' => $d1State === 'ok' && $wa['state'] === 'working', 'd1' => $d1State, 'whatsapp' => $wa]);
    }
}

if (!function_exists('bk_route_reset_data')) {
    function bk_route_reset_data(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $body = bk_body();
        if (($body['confirm'] ?? '') !== 'LIMPIAR') {
            bk_json(['error' => 'Escribe LIMPIAR para confirmar la limpieza'], 400);
        }
        $counts = [];
        foreach ([
            ['notificaciones', 'notification_logs'],
            ['recordatorios', 'reminders'],
            ['recordatoriosPersonalizados', 'custom_reminders'],
            ['pagos', 'barber_payments'],
            ['citas', 'bookings']
        ] as [$label, $table]) {
            $row = $d1->first("SELECT COUNT(*) AS n FROM $table");
            $counts[$label] = (int) ($row['n'] ?? 0);
            $d1->query("DELETE FROM $table");
        }
        bk_json(['ok' => true, 'deleted' => $counts, 'kept' => ['barbers', 'services', 'settings']]);
    }
}
