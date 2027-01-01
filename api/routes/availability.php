<?php
/**
 * Ruta: GET /api/availability?date=YYYY-MM-DD
 * Devuelve los bloques ocupados (sin cancelaciones).
 */
declare(strict_types=1);

if (!function_exists('bk_route_availability')) {
    function bk_route_availability(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        $date = trim((string) ($_GET['date'] ?? ''));
        $rows = $date !== ''
            ? $d1->query(
                "SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada' AND booking_date = ?",
                [$date]
            )
            : $d1->query("SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada'");

        $busySlots = array_map(static fn (array $r): array => [
            'date'     => (string) $r['booking_date'],
            'time'     => (string) $r['booking_time'],
            'duration' => (int) $r['duration'],
            'barberId' => (string) $r['barber_id'],
            'status'   => (string) $r['status'],
        ], $rows);

        $blockRows = $date !== ''
            ? $d1->query("SELECT * FROM time_off WHERE start_date <= ? AND end_date >= ? ORDER BY start_date ASC", [$date, $date])
            : $d1->query("SELECT * FROM time_off ORDER BY start_date ASC");
        $blocks = array_map(static fn (array $b): array => [
            'id'        => (string) $b['id'],
            'barberId'  => (string) $b['barber_id'],
            'startDate' => (string) $b['start_date'],
            'endDate'   => (string) $b['end_date'],
            'startTime' => (string) ($b['start_time'] ?? ''),
            'endTime'   => (string) ($b['end_time'] ?? ''),
            'allDay'    => (int) ($b['all_day'] ?? 1) === 1,
            'reason'    => (string) ($b['reason'] ?? ''),
        ], $blockRows);

        bk_json(['busySlots' => $busySlots, 'blocks' => $blocks]);
    }
}
