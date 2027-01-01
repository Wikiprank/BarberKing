<?php
/**
 * Recordatorios personalizados por cliente (admin):
 *   GET    /api/custom-reminders
 *   POST   /api/custom-reminders
 *   PATCH  /api/custom-reminders/:id
 *   DELETE /api/custom-reminders/:id
 *   POST   /api/custom-reminders/:id/send
 */
declare(strict_types=1);

if (!function_exists('bk_route_custom_reminders_list')) {
    function bk_route_custom_reminders_list(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        bk_json(['reminders' => $d1->query('SELECT * FROM custom_reminders ORDER BY due_at ASC LIMIT 300')]);
    }
}

if (!function_exists('bk_route_custom_reminders_create')) {
    function bk_route_custom_reminders_create(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $body = bk_body();
        $phone = bk_digits((string) ($body['clientPhone'] ?? ''));
        $name = mb_substr(trim((string) ($body['clientName'] ?? '')), 0, 120);
        $dueRaw = trim((string) ($body['dueAt'] ?? ''));
        $ts = strtotime($dueRaw);
        if ($name === '' || !preg_match('/^\d{8,15}$/', $phone) || $ts === false) {
            bk_json(['error' => 'Completa nombre, teléfono válido y fecha/hora del recordatorio'], 400);
        }
        $settings = bk_settings_map($d1);
        $brand = $settings['brand_name'] ?? 'BarberKing';
        $firstName = explode(' ', $name)[0];
        $message = mb_substr(trim((string) ($body['message'] ?? '')), 0, 1500)
            ?: "Hola {$firstName} 👋 Te recordamos desde {$brand} tu próximo corte. Agenda tu cita respondiendo este mensaje.";
        $id = bin2hex(random_bytes(16));
        $d1->query(
            'INSERT INTO custom_reminders (id, client_name, client_phone, message, due_at) VALUES (?, ?, ?, ?, ?)',
            [$id, $name, $phone, $message, gmdate('Y-m-d\TH:i:s\Z', $ts)]
        );
        bk_json(['ok' => true, 'id' => $id]);
    }
}

if (!function_exists('bk_route_custom_reminders_update')) {
    function bk_route_custom_reminders_update(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = rawurldecode((string) ($match[1] ?? ''));
        $existing = $d1->first('SELECT * FROM custom_reminders WHERE id = ?', [$id]);
        if (!$existing) bk_json(['error' => 'Recordatorio no encontrado'], 404);
        $body = bk_body();
        $allowed = ['pending', 'sent', 'cancelled'];
        if (isset($body['status']) && !in_array($body['status'], $allowed, true)) {
            bk_json(['error' => 'Estado inválido'], 400);
        }
        $status = $body['status'] ?? $existing['status'];
        $dueAt = $existing['due_at'];
        if (!empty($body['dueAt'])) {
            $ts = strtotime((string) $body['dueAt']);
            if ($ts !== false) $dueAt = gmdate('Y-m-d\TH:i:s\Z', $ts);
        }
        $message = array_key_exists('message', $body) && trim((string) $body['message']) !== ''
            ? mb_substr(trim((string) $body['message']), 0, 1500)
            : (string) $existing['message'];
        $d1->query('UPDATE custom_reminders SET status = ?, due_at = ?, message = ? WHERE id = ?', [$status, $dueAt, $message, $id]);
        bk_json(['ok' => true]);
    }
}

if (!function_exists('bk_route_custom_reminders_delete')) {
    function bk_route_custom_reminders_delete(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $d1->query('DELETE FROM custom_reminders WHERE id = ?', [rawurldecode((string) ($match[1] ?? ''))]);
        bk_json(['ok' => true]);
    }
}

if (!function_exists('bk_route_custom_reminders_send')) {
    function bk_route_custom_reminders_send(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        bk_json(['error' => 'El envío automático por WAHA se ejecuta desde el Cloudflare Worker'], 400);
    }
}
