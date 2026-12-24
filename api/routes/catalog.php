<?php
/**
 * Ruta: GET /api/catalog
 * Devuelve servicios activos, barberos activos y ajustes del negocio.
 */
declare(strict_types=1);

if (!function_exists('bk_route_catalog')) {
    function bk_route_catalog(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        $services = $d1->query('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC');
        $barbers  = $d1->query('SELECT * FROM barbers WHERE is_active = 1 ORDER BY sort_order ASC');

        foreach ($barbers as &$barber) {
            $specialties = json_decode((string) ($barber['specialties_json'] ?? '[]'), true);
            $barber['specialties'] = is_array($specialties) ? $specialties : [];
        }
        unset($barber);

        bk_json([
            'settings' => bk_settings_map($d1),
            'services' => $services,
            'barbers'  => $barbers,
        ]);
    }
}
