<?php
/**
 * Rutas de control de pagos a barberos (admin):
 *   GET    /api/payroll
 *   POST   /api/payroll
 *   DELETE /api/payroll/:id
 */
declare(strict_types=1);

if (!function_exists('bk_route_payroll_list')) {
    function bk_route_payroll_list(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $res = $d1->query('SELECT * FROM barber_payments ORDER BY paid_at DESC, rowid DESC LIMIT 300');
        bk_json(['payments' => $res]);
    }
}

if (!function_exists('bk_route_payroll_create')) {
    function bk_route_payroll_create(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $body = bk_body();
        $num = static function ($v, float $fallback = 0.0): float {
            return is_numeric($v) ? (float) $v : $fallback;
        };
        $row = [
            'id'             => bin2hex(random_bytes(16)),
            'barber_id'      => mb_substr((string) ($body['barberId'] ?? ''), 0, 80),
            'barber_name'    => mb_substr((string) ($body['barberName'] ?? ''), 0, 120),
            'period_from'    => mb_substr((string) ($body['periodFrom'] ?? ''), 0, 20),
            'period_to'      => mb_substr((string) ($body['periodTo'] ?? ''), 0, 20),
            'haircuts'       => max(0, (int) round($num($body['haircuts'] ?? 0))),
            'gross_amount'   => max(0, $num($body['grossAmount'] ?? 0)),
            'commission_pct' => min(100, max(0, $num($body['commissionPct'] ?? 50, 50))),
            'amount_paid'    => max(0, $num($body['amountPaid'] ?? 0)),
            'note'           => mb_substr((string) ($body['note'] ?? ''), 0, 300),
        ];
        if ($row['barber_id'] === '' || $row['barber_name'] === '') {
            bk_json(['error' => 'Falta el barbero'], 400);
        }
        $d1->query(
            'INSERT INTO barber_payments
                (id, barber_id, barber_name, period_from, period_to, haircuts, gross_amount, commission_pct, amount_paid, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            array_values($row)
        );
        bk_json(['ok' => true, 'payment' => $row]);
    }
}

if (!function_exists('bk_route_payroll_delete')) {
    function bk_route_payroll_delete(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = rawurldecode((string) ($match[1] ?? ''));
        $d1->query('DELETE FROM barber_payments WHERE id = ?', [$id]);
        bk_json(['ok' => true]);
    }
}
