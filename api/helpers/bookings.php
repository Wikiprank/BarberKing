<?php
/**
 * ============================================================
 *  BARBERKING — HELPERS DE RESERVAS Y CATÁLOGO (API PHP)
 * ============================================================
 */
declare(strict_types=1);

if (!function_exists('bk_time_to_min')) {
    /**
     * Convierte "HH:MM" en minutos desde medianoche.
     */
    function bk_time_to_min(string $hhmm): int
    {
        [$h, $m] = array_map('intval', explode(':', $hhmm) + [0, 0]);
        return ($h * 60) + $m;
    }
}

if (!function_exists('bk_map_booking')) {
    /**
     * Normaliza una fila D1 (snake_case) al contrato JSON del frontend.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    function bk_map_booking(array $row): array
    {
        $notifs = json_decode((string) ($row['notifications_json'] ?? '{}'), true);
        if (!is_array($notifs)) {
            $notifs = [];
        }
        return [
            'id'            => (string) ($row['id'] ?? ''),
            'code'          => (string) ($row['code'] ?? ''),
            'serviceId'     => (string) ($row['service_id'] ?? ''),
            'serviceName'   => (string) ($row['service_name'] ?? ''),
            'duration'      => (int) ($row['duration'] ?? 45),
            'price'         => (float) ($row['price'] ?? 0),
            'barberId'      => (string) ($row['barber_id'] ?? ''),
            'barberName'    => (string) ($row['barber_name'] ?? ''),
            'date'          => (string) ($row['booking_date'] ?? ''),
            'time'          => (string) ($row['booking_time'] ?? ''),
            'clientName'    => (string) ($row['client_name'] ?? ''),
            'clientPhone'   => (string) ($row['client_phone'] ?? ''),
            'clientEmail'   => (string) ($row['client_email'] ?? ''),
            'notes'         => (string) ($row['notes'] ?? ''),
            'status'        => (string) ($row['status'] ?? 'confirmada'),
            'notifications' => $notifs,
            'createdAt'     => (string) ($row['created_at'] ?? ''),
            'updatedAt'     => (string) ($row['updated_at'] ?? ''),
        ];
    }
}

if (!function_exists('bk_settings_map')) {
    /**
     * Devuelve la tabla `settings` como array clave => valor.
     *
     * @return array<string, string>
     */
    function bk_settings_map(BarberKingD1 $d1): array
    {
        $rows = $d1->query('SELECT key, value FROM settings');
        $settings = [];
        foreach ($rows as $row) {
            $settings[(string) $row['key']] = (string) $row['value'];
        }
        return $settings;
    }
}
