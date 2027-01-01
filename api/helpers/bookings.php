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

if (!function_exists('bk_build_hours_label')) {
    /**
     * Etiqueta pública del horario ("Mar – Dom · 10:00 AM – 9:00 PM") derivada
     * de los datos reales del panel: días cerrados y horas de atención.
     * Paridad con buildHoursLabel() del Worker (worker/utils.js).
     *
     * @param int   $openHour   Hora de apertura (0-23)
     * @param int   $closeHour  Hora de cierre (1-24)
     * @param int[] $closedDays Días cerrados (0=Dom ... 6=Sáb)
     */
    function bk_build_hours_label(int $openHour, int $closeHour, array $closedDays): string
    {
        $dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        $closed = array_values(array_unique(array_map('intval', $closedDays)));
        $open = array_values(array_filter([0, 1, 2, 3, 4, 5, 6], static fn ($d) => !in_array((int) $d, $closed, true)));
        if ($open === []) {
            return 'Cerrado';
        }
        $fmt12 = static function (int $h): string {
            $hh = (($h % 24) + 24) % 24;
            return sprintf('%d:00 %s', $hh % 12 ?: 12, $hh >= 12 ? 'PM' : 'AM');
        };
        $hoursText = $fmt12($openHour) . ' – ' . $fmt12($closeHour);
        if (count($open) === 7) {
            return 'Todos los días · ' . $hoursText;
        }
        // Ordenar empezando por lunes (1..6, luego 0) y detectar tramos continuos.
        $rank = static fn (int $d): int => $d === 0 ? 7 : $d;
        usort($open, static fn (int $a, int $b): int => $rank($a) <=> $rank($b));
        $contiguous = true;
        for ($i = 1, $n = count($open); $i < $n; $i++) {
            if ($rank($open[$i]) !== $rank($open[$i - 1]) + 1) {
                $contiguous = false;
                break;
            }
        }
        $daysText = count($open) === 1
            ? $dayNames[$open[0]]
            : ($contiguous
                ? $dayNames[$open[0]] . ' – ' . $dayNames[$open[count($open) - 1]]
                : implode(', ', array_map(static fn (int $d): string => $dayNames[$d], $open)));
        return $daysText . ' · ' . $hoursText;
    }
}
